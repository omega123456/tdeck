import process from 'node:process';
import type { ResolvedConfig, ResolvedSuite } from '../config/resolved.ts';
import { BailMode } from '../config/schema.ts';
import type { ProgressReading } from '../model/progress.ts';
import {
  NotRunReason,
  notRunResult,
  SuiteTermination,
  type BailInfo,
  type RunEntry,
  type RunResult,
  type SuiteIdentity,
  type SuiteResult,
} from '../model/run.ts';
import { SuiteState, suiteState } from '../model/suite-state.ts';
import {
  StopReason,
  type Awaitable,
  type OutputStream,
  type Reporter,
} from '../plugins/contracts.ts';
import {
  handleInterrupts,
  type InterruptTarget,
  type InterruptWiring,
} from './interrupt.ts';
import {
  LiveProcesses,
  TERMINATION_GRACE_MS,
  treeSignalsFor,
  type TreeOptions,
} from './process-tree.ts';
import {
  containerSessionsFor,
  type ContainerSessions,
} from '../containers/sessions.ts';
import { QueueState } from './queue-state.ts';
import { executeSuite, type ExecutionContext } from './suite-executor.ts';

export interface NamedReporter {
  readonly name: string;
  readonly reporter: Reporter;
}

export interface ReporterTargets {
  readonly terminal: Reporter;
  readonly extras: readonly NamedReporter[];
  readonly stderr: OutputStream;
}

export type SuiteExecutor = (
  suite: ResolvedSuite,
  context: ExecutionContext,
) => Promise<SuiteResult>;

export interface SchedulerOptions {
  readonly config: ResolvedConfig;
  readonly reporters: ReporterTargets;
  readonly interrupts?: InterruptWiring;
  readonly execute?: SuiteExecutor;
  readonly now?: () => Date;
  readonly platform?: NodeJS.Platform;
  readonly tree?: TreeOptions;
}

interface BailTrigger {
  readonly suite: string;
  readonly failureCount: number;
}

const suiteIdentity = (suite: ResolvedSuite): SuiteIdentity => ({
  key: suite.key,
  name: suite.name,
  runner: suite.runner,
});

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

async function notifyExtra(
  entry: NamedReporter,
  stderr: OutputStream,
  invoke: (reporter: Reporter) => Awaitable<void>,
): Promise<void> {
  try {
    await invoke(entry.reporter);
  } catch (error) {
    stderr.write(
      `tdeck: reporter "${entry.name}" failed: ${errorMessage(error)}\n`,
    );
  }
}

async function notifyAll(
  targets: ReporterTargets,
  invoke: (reporter: Reporter) => Awaitable<void>,
): Promise<void> {
  await invoke(targets.terminal);
  await Promise.all(
    targets.extras.map((entry) => notifyExtra(entry, targets.stderr, invoke)),
  );
}

const countState = (entries: readonly RunEntry[], target: SuiteState): number =>
  entries.filter((entry) => suiteState(entry.result) === target).length;

const notRunReasonFor = (stop: StopReason | null): NotRunReason =>
  stop === StopReason.interrupt ? NotRunReason.interrupt : NotRunReason.bail;

const defaultTree = (platform: NodeJS.Platform): TreeOptions => ({
  signals: treeSignalsFor(platform),
  graceMs: TERMINATION_GRACE_MS,
});

class RunSession implements InterruptTarget {
  readonly #config: ResolvedConfig;
  readonly #reporters: ReporterTargets;
  readonly #execute: SuiteExecutor;
  readonly #now: () => Date;
  readonly #platform: NodeJS.Platform;
  readonly #tree: TreeOptions;
  readonly #processes = new LiveProcesses();
  readonly #containers: ContainerSessions;
  readonly #controllers = new Map<string, AbortController>();
  readonly #results = new Map<string, SuiteResult>();
  readonly #pendingNotifications = new Set<Promise<void>>();
  #queue: QueueState<ResolvedSuite>;
  #bailTrigger: BailTrigger | null = null;
  #aborted = false;
  #settled = false;
  #resolveIdle: () => void = () => undefined;
  #rejectIdle: (error: unknown) => void = () => undefined;

  constructor(options: SchedulerOptions) {
    this.#config = options.config;
    this.#reporters = options.reporters;
    this.#execute = options.execute ?? executeSuite;
    this.#now = options.now ?? (() => new Date());
    this.#platform = options.platform ?? process.platform;
    this.#tree = options.tree ?? defaultTree(this.#platform);
    this.#queue = QueueState.of(options.config.suites);
    this.#containers = containerSessionsFor(options.config.settings);
  }

  isStopping(): boolean {
    return this.#queue.isStopping;
  }

  interrupt(): void {
    if (this.#queue.isStopping) return;
    this.#queue = this.#queue.stopped(StopReason.interrupt);
    this.#abortActive(SuiteTermination.interrupted);
    this.#trackNotification(
      notifyAll(this.#reporters, (reporter) =>
        reporter.runStopping({
          reason: StopReason.interrupt,
          cancelsRunning: true,
        }),
      ),
    );
    this.#checkIdle();
  }

  async forceQuit(): Promise<void> {
    this.#aborted = true;
    this.#processes.forceKillAll();
    const abortedAt = this.#now();
    await notifyAll(this.#reporters, (reporter) =>
      reporter.runAborted({ abortedAt: abortedAt }),
    );
    this.#settleIdle();
  }

  async run(): Promise<RunResult> {
    const startedAt = this.#now();
    const identities = this.#config.suites.map(suiteIdentity);
    await notifyAll(this.#reporters, (reporter) =>
      reporter.runStarted({
        suites: identities,
        scope: this.#config.scope,
        startedAt: startedAt,
      }),
    );
    await this.#driveQueue();
    await this.#drainNotifications();
    return this.#finalize(startedAt);
  }

  #driveQueue(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.#resolveIdle = resolve;
      this.#rejectIdle = reject;
      void this.#pump().catch((error) => this.#failRun(error));
    });
  }

  async #pump(): Promise<void> {
    const concurrency = this.#config.settings.concurrency;
    let nextSuite = this.#queue.next(concurrency);
    while (nextSuite !== null) {
      await this.#launch(nextSuite);
      nextSuite = this.#queue.next(concurrency);
    }
    this.#checkIdle();
  }

  async #launch(suite: ResolvedSuite): Promise<void> {
    const controller = new AbortController();
    this.#queue = this.#queue.started(suite);
    this.#controllers.set(suite.key, controller);
    const identity = suiteIdentity(suite);
    await notifyAll(this.#reporters, (reporter) =>
      reporter.suiteStarted({ suite: identity, startedAt: this.#now() }),
    );
    const context = this.#executionContext(identity, controller.signal);
    void this.#execute(suite, context).then(
      (result) => this.#finishSuite(suite, result),
      (error) => this.#failRun(error),
    );
  }

  #executionContext(
    identity: SuiteIdentity,
    signal: AbortSignal,
  ): ExecutionContext {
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

  #onProgress(identity: SuiteIdentity, reading: ProgressReading): void {
    if (this.#aborted) return;
    this.#trackNotification(
      notifyAll(this.#reporters, (reporter) =>
        reporter.suiteProgress({ suite: identity, reading: reading }),
      ),
    );
  }

  async #finishSuite(suite: ResolvedSuite, result: SuiteResult): Promise<void> {
    this.#controllers.delete(suite.key);
    if (this.#aborted) return;
    this.#results.set(suite.key, result);
    const failed = suiteState(result) === SuiteState.failed;
    this.#queue = this.#queue.finished(suite, failed);
    const identity = suiteIdentity(suite);
    await notifyAll(this.#reporters, (reporter) =>
      reporter.suiteFinished({ suite: identity, result: result }),
    );
    await this.#maybeBail(suite);
    await this.#pump();
  }

  #shouldBail(): boolean {
    const threshold = this.#config.settings.bail;
    if (threshold === null) return false;
    if (this.#queue.isStopping) return false;
    if (this.#queue.failedCount < threshold) return false;
    return this.#hasWorkToStop();
  }

  #hasWorkToStop(): boolean {
    if (this.#queue.queued.length > 0) return true;
    const cancels = this.#config.settings.bailMode === BailMode.cancel;
    return cancels && this.#queue.running.length > 0;
  }

  async #maybeBail(suite: ResolvedSuite): Promise<void> {
    if (!this.#shouldBail()) return;
    const cancelsRunning = this.#config.settings.bailMode === BailMode.cancel;
    this.#bailTrigger = {
      suite: suite.name,
      failureCount: this.#queue.failedCount,
    };
    this.#queue = this.#queue.stopped(StopReason.bail);
    if (cancelsRunning) this.#abortActive(SuiteTermination.cancelled);
    await notifyAll(this.#reporters, (reporter) =>
      reporter.runStopping({
        reason: StopReason.bail,
        cancelsRunning: cancelsRunning,
      }),
    );
  }

  #abortActive(termination: SuiteTermination): void {
    this.#controllers.forEach((controller) => controller.abort(termination));
  }

  #checkIdle(): void {
    if (this.#aborted) return;
    const hasRunning = this.#queue.running.length > 0;
    const hasNext =
      this.#queue.next(this.#config.settings.concurrency) !== null;
    if (hasRunning || hasNext) return;
    this.#settleIdle();
  }

  #settleIdle(): void {
    if (this.#settled) return;
    this.#settled = true;
    this.#resolveIdle();
  }

  #failRun(error: unknown): void {
    if (this.#settled) return;
    this.#settled = true;
    this.#rejectIdle(error);
  }

  #trackNotification(promise: Promise<void>): void {
    const tracked = promise.catch((error) => this.#failRun(error));
    this.#pendingNotifications.add(tracked);
    void tracked.finally(() => this.#pendingNotifications.delete(tracked));
  }

  async #drainNotifications(): Promise<void> {
    await Promise.all([...this.#pendingNotifications]);
  }

  async #emitNotRun(): Promise<void> {
    const reason = notRunReasonFor(this.#queue.stop);
    for (const suite of this.#config.suites) {
      if (this.#results.has(suite.key)) continue;
      const result = notRunResult(reason);
      this.#results.set(suite.key, result);
      const identity = suiteIdentity(suite);
      await notifyAll(this.#reporters, (reporter) =>
        reporter.suiteFinished({ suite: identity, result: result }),
      );
    }
  }

  #entries(): RunEntry[] {
    const reason = notRunReasonFor(this.#queue.stop);
    return this.#config.suites.map((suite) => ({
      suite: suiteIdentity(suite),
      result: this.#results.get(suite.key) ?? notRunResult(reason),
    }));
  }

  #bailInfo(entries: readonly RunEntry[]): BailInfo | null {
    if (this.#bailTrigger === null) return null;
    return {
      triggerSuite: this.#bailTrigger.suite,
      failureCount: this.#bailTrigger.failureCount,
      cancelledCount: countState(entries, SuiteState.cancelled),
      notRunCount: countState(entries, SuiteState.notRun),
    };
  }

  async #finalize(startedAt: Date): Promise<RunResult> {
    if (this.#aborted) {
      return this.#buildResult(startedAt);
    }
    await this.#emitNotRun();
    const run = this.#buildResult(startedAt);
    await notifyAll(this.#reporters, (reporter) =>
      reporter.runFinished({ run: run }),
    );
    return run;
  }

  #buildResult(startedAt: Date): RunResult {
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

export async function runSuites(options: SchedulerOptions): Promise<RunResult> {
  const session = new RunSession(options);
  const stopListening =
    options.interrupts === undefined
      ? () => undefined
      : handleInterrupts(options.interrupts, session);
  try {
    return await session.run();
  } finally {
    stopListening();
  }
}
