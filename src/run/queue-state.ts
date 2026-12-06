import type { StopReason } from '../plugins/contracts.ts';

export interface QueuedSuite {
  readonly key: string;
  readonly exclusive: boolean;
}

export class QueueState<TSuite extends QueuedSuite> {
  readonly queued: readonly TSuite[];
  readonly running: readonly TSuite[];
  readonly failedCount: number;
  readonly stop: StopReason | null;

  constructor(
    queued: readonly TSuite[],
    running: readonly TSuite[],
    counts: { readonly failedCount: number; readonly stop: StopReason | null },
  ) {
    this.queued = queued;
    this.running = running;
    this.failedCount = counts.failedCount;
    this.stop = counts.stop;
  }

  static of<TSuite extends QueuedSuite>(
    suites: readonly TSuite[],
  ): QueueState<TSuite> {
    return new QueueState(suites, [], { failedCount: 0, stop: null });
  }

  get isStopping(): boolean {
    return this.stop !== null;
  }

  next(concurrency: number): TSuite | null {
    const head = this.queued.at(0);
    if (head === undefined) return null;
    if (this.isStopping) return null;
    if (this.running.length >= concurrency) return null;
    if (this.#exclusiveRunning()) return null;
    if (this.#mustWaitForIdle(head)) return null;
    return head;
  }

  started(suite: TSuite): QueueState<TSuite> {
    return this.#with({
      queued: this.queued.filter((queued) => queued.key !== suite.key),
      running: [...this.running, suite],
    });
  }

  finished(suite: TSuite, failed: boolean): QueueState<TSuite> {
    return this.#with({
      running: this.running.filter((running) => running.key !== suite.key),
      failedCount: this.failedCount + (failed ? 1 : 0),
    });
  }

  stopped(reason: StopReason): QueueState<TSuite> {
    return this.#with({ queued: [], stop: reason });
  }

  #exclusiveRunning(): boolean {
    return this.running.some((running) => running.exclusive);
  }

  #mustWaitForIdle(head: TSuite): boolean {
    return head.exclusive && this.running.length > 0;
  }

  #with(changes: Partial<QueueChanges<TSuite>>): QueueState<TSuite> {
    return new QueueState(
      changes.queued ?? this.queued,
      changes.running ?? this.running,
      {
        failedCount: changes.failedCount ?? this.failedCount,
        stop: changes.stop ?? this.stop,
      },
    );
  }
}

interface QueueChanges<TSuite> {
  readonly queued: readonly TSuite[];
  readonly running: readonly TSuite[];
  readonly failedCount: number;
  readonly stop: StopReason;
}
