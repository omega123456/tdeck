import process from 'node:process';
import { BailMode } from "../config/schema.js";
import { NotRunReason, notRunResult, SuiteTermination, } from "../model/run.js";
import { SuiteState, suiteState } from "../model/suite-state.js";
import { StopReason, } from "../plugins/contracts.js";
import { handleInterrupts, } from "./interrupt.js";
import { LiveProcesses, TERMINATION_GRACE_MS, treeSignalsFor, } from "./process-tree.js";
import { containerSessionsFor, } from "../containers/sessions.js";
import { QueueState } from "./queue-state.js";
import { executeSuite } from "./suite-executor.js";
const suiteIdentity = (suite) => ({
    key: suite.key,
    name: suite.name,
    runner: suite.runner,
});
const errorMessage = (error) => error instanceof Error ? error.message : String(error);
async function notifyExtra(entry, stderr, invoke) {
    try {
        await invoke(entry.reporter);
    }
    catch (error) {
        stderr.write(`tdeck: reporter "${entry.name}" failed: ${errorMessage(error)}\n`);
    }
}
async function notifyAll(targets, invoke) {
    await invoke(targets.terminal);
    await Promise.all(targets.extras.map((entry) => notifyExtra(entry, targets.stderr, invoke)));
}
const countState = (entries, target) => entries.filter((entry) => suiteState(entry.result) === target).length;
const notRunReasonFor = (stop) => stop === StopReason.interrupt ? NotRunReason.interrupt : NotRunReason.bail;
const defaultTree = (platform) => ({
    signals: treeSignalsFor(platform),
    graceMs: TERMINATION_GRACE_MS,
});
class RunSession {
    #config;
    #reporters;
    #execute;
    #now;
    #platform;
    #tree;
    #processes = new LiveProcesses();
    #containers;
    #controllers = new Map();
    #results = new Map();
    #pendingNotifications = new Set();
    #queue;
    #bailTrigger = null;
    #aborted = false;
    #settled = false;
    #resolveIdle = () => undefined;
    #rejectIdle = () => undefined;
    constructor(options) {
        this.#config = options.config;
        this.#reporters = options.reporters;
        this.#execute = options.execute ?? executeSuite;
        this.#now = options.now ?? (() => new Date());
        this.#platform = options.platform ?? process.platform;
        this.#tree = options.tree ?? defaultTree(this.#platform);
        this.#queue = QueueState.of(options.config.suites);
        this.#containers = containerSessionsFor(options.config.settings);
    }
    isStopping() {
        return this.#queue.isStopping;
    }
    interrupt() {
        if (this.#queue.isStopping)
            return;
        this.#queue = this.#queue.stopped(StopReason.interrupt);
        this.#abortActive(SuiteTermination.interrupted);
        this.#trackNotification(notifyAll(this.#reporters, (reporter) => reporter.runStopping({
            reason: StopReason.interrupt,
            cancelsRunning: true,
        })));
        this.#checkIdle();
    }
    async forceQuit() {
        this.#aborted = true;
        this.#processes.forceKillAll();
        const abortedAt = this.#now();
        await notifyAll(this.#reporters, (reporter) => reporter.runAborted({ abortedAt: abortedAt }));
        this.#settleIdle();
    }
    async run() {
        const startedAt = this.#now();
        const identities = this.#config.suites.map(suiteIdentity);
        await notifyAll(this.#reporters, (reporter) => reporter.runStarted({
            suites: identities,
            scope: this.#config.scope,
            startedAt: startedAt,
        }));
        await this.#driveQueue();
        await this.#drainNotifications();
        return this.#finalize(startedAt);
    }
    #driveQueue() {
        return new Promise((resolve, reject) => {
            this.#resolveIdle = resolve;
            this.#rejectIdle = reject;
            void this.#pump().catch((error) => this.#failRun(error));
        });
    }
    async #pump() {
        const concurrency = this.#config.settings.concurrency;
        let nextSuite = this.#queue.next(concurrency);
        while (nextSuite !== null) {
            await this.#launch(nextSuite);
            nextSuite = this.#queue.next(concurrency);
        }
        this.#checkIdle();
    }
    async #launch(suite) {
        const controller = new AbortController();
        this.#queue = this.#queue.started(suite);
        this.#controllers.set(suite.key, controller);
        const identity = suiteIdentity(suite);
        await notifyAll(this.#reporters, (reporter) => reporter.suiteStarted({ suite: identity, startedAt: this.#now() }));
        const context = this.#executionContext(identity, controller.signal);
        void this.#execute(suite, context).then((result) => this.#finishSuite(suite, result), (error) => this.#failRun(error));
    }
    #executionContext(identity, signal) {
        return {
            projectRoot: this.#config.settings.projectRoot,
            signal: signal,
            processes: this.#processes,
            tree: this.#tree,
            platform: this.#platform,
            containers: this.#containers,
            now: this.#now,
            onReading: (reading) => this.#onProgress(identity, reading),
        };
    }
    #onProgress(identity, reading) {
        if (this.#aborted)
            return;
        this.#trackNotification(notifyAll(this.#reporters, (reporter) => reporter.suiteProgress({ suite: identity, reading: reading })));
    }
    async #finishSuite(suite, result) {
        this.#controllers.delete(suite.key);
        if (this.#aborted)
            return;
        this.#results.set(suite.key, result);
        const failed = suiteState(result) === SuiteState.failed;
        this.#queue = this.#queue.finished(suite, failed);
        const identity = suiteIdentity(suite);
        await notifyAll(this.#reporters, (reporter) => reporter.suiteFinished({ suite: identity, result: result }));
        await this.#maybeBail(suite);
        await this.#pump();
    }
    #shouldBail() {
        const threshold = this.#config.settings.bail;
        if (threshold === null)
            return false;
        if (this.#queue.isStopping)
            return false;
        if (this.#queue.failedCount < threshold)
            return false;
        return this.#hasWorkToStop();
    }
    #hasWorkToStop() {
        if (this.#queue.queued.length > 0)
            return true;
        const cancels = this.#config.settings.bailMode === BailMode.cancel;
        return cancels && this.#queue.running.length > 0;
    }
    async #maybeBail(suite) {
        if (!this.#shouldBail())
            return;
        const cancelsRunning = this.#config.settings.bailMode === BailMode.cancel;
        this.#bailTrigger = {
            suite: suite.name,
            failureCount: this.#queue.failedCount,
        };
        this.#queue = this.#queue.stopped(StopReason.bail);
        if (cancelsRunning)
            this.#abortActive(SuiteTermination.cancelled);
        await notifyAll(this.#reporters, (reporter) => reporter.runStopping({
            reason: StopReason.bail,
            cancelsRunning: cancelsRunning,
        }));
    }
    #abortActive(termination) {
        this.#controllers.forEach((controller) => controller.abort(termination));
    }
    #checkIdle() {
        if (this.#aborted)
            return;
        const hasRunning = this.#queue.running.length > 0;
        const hasNext = this.#queue.next(this.#config.settings.concurrency) !== null;
        if (hasRunning || hasNext)
            return;
        this.#settleIdle();
    }
    #settleIdle() {
        if (this.#settled)
            return;
        this.#settled = true;
        this.#resolveIdle();
    }
    #failRun(error) {
        if (this.#settled)
            return;
        this.#settled = true;
        this.#rejectIdle(error);
    }
    #trackNotification(promise) {
        const tracked = promise.catch((error) => this.#failRun(error));
        this.#pendingNotifications.add(tracked);
        void tracked.finally(() => this.#pendingNotifications.delete(tracked));
    }
    async #drainNotifications() {
        await Promise.all([...this.#pendingNotifications]);
    }
    async #emitNotRun() {
        const reason = notRunReasonFor(this.#queue.stop);
        for (const suite of this.#config.suites) {
            if (this.#results.has(suite.key))
                continue;
            const result = notRunResult(reason);
            this.#results.set(suite.key, result);
            const identity = suiteIdentity(suite);
            await notifyAll(this.#reporters, (reporter) => reporter.suiteFinished({ suite: identity, result: result }));
        }
    }
    #entries() {
        const reason = notRunReasonFor(this.#queue.stop);
        return this.#config.suites.map((suite) => ({
            suite: suiteIdentity(suite),
            result: this.#results.get(suite.key) ?? notRunResult(reason),
        }));
    }
    #bailInfo(entries) {
        if (this.#bailTrigger === null)
            return null;
        return {
            triggerSuite: this.#bailTrigger.suite,
            failureCount: this.#bailTrigger.failureCount,
            cancelledCount: countState(entries, SuiteState.cancelled),
            notRunCount: countState(entries, SuiteState.notRun),
        };
    }
    async #finalize(startedAt) {
        if (this.#aborted) {
            return this.#buildResult(startedAt);
        }
        await this.#emitNotRun();
        const run = this.#buildResult(startedAt);
        await notifyAll(this.#reporters, (reporter) => reporter.runFinished({ run: run }));
        return run;
    }
    #buildResult(startedAt) {
        const entries = this.#entries();
        return {
            entries: entries,
            interval: { start: startedAt, end: this.#now() },
            interrupted: this.#aborted || this.#queue.stop === StopReason.interrupt,
            scope: this.#config.scope,
            bail: this.#bailInfo(entries),
        };
    }
}
export async function runSuites(options) {
    const session = new RunSession(options);
    const stopListening = options.interrupts === undefined
        ? () => undefined
        : handleInterrupts(options.interrupts, session);
    try {
        return await session.run();
    }
    finally {
        stopListening();
    }
}
