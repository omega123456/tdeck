var _a;
export class QueueState {
    queued;
    running;
    failedCount;
    stop;
    constructor(queued, running, counts) {
        this.queued = queued;
        this.running = running;
        this.failedCount = counts.failedCount;
        this.stop = counts.stop;
    }
    static of(suites) {
        return new _a(suites, [], { failedCount: 0, stop: null });
    }
    get isStopping() {
        return this.stop !== null;
    }
    next(concurrency) {
        const head = this.queued.at(0);
        if (head === undefined)
            return null;
        if (this.isStopping)
            return null;
        if (this.running.length >= concurrency)
            return null;
        if (this.#exclusiveRunning())
            return null;
        if (this.#mustWaitForIdle(head))
            return null;
        return head;
    }
    started(suite) {
        return this.#with({
            queued: this.queued.filter((queued) => queued.key !== suite.key),
            running: [...this.running, suite],
        });
    }
    finished(suite, failed) {
        return this.#with({
            running: this.running.filter((running) => running.key !== suite.key),
            failedCount: this.failedCount + (failed ? 1 : 0),
        });
    }
    stopped(reason) {
        return this.#with({ queued: [], stop: reason });
    }
    #exclusiveRunning() {
        return this.running.some((running) => running.exclusive);
    }
    #mustWaitForIdle(head) {
        return head.exclusive && this.running.length > 0;
    }
    #with(changes) {
        return new _a(changes.queued ?? this.queued, changes.running ?? this.running, {
            failedCount: changes.failedCount ?? this.failedCount,
            stop: changes.stop ?? this.stop,
        });
    }
}
_a = QueueState;
