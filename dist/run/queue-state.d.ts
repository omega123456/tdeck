import type { StopReason } from '../plugins/contracts.ts';
export interface QueuedSuite {
    readonly key: string;
    readonly exclusive: boolean;
}
export declare class QueueState<TSuite extends QueuedSuite> {
    #private;
    readonly queued: readonly TSuite[];
    readonly running: readonly TSuite[];
    readonly failedCount: number;
    readonly stop: StopReason | null;
    constructor(queued: readonly TSuite[], running: readonly TSuite[], counts: {
        readonly failedCount: number;
        readonly stop: StopReason | null;
    });
    static of<TSuite extends QueuedSuite>(suites: readonly TSuite[]): QueueState<TSuite>;
    get isStopping(): boolean;
    next(concurrency: number): TSuite | null;
    started(suite: TSuite): QueueState<TSuite>;
    finished(suite: TSuite, failed: boolean): QueueState<TSuite>;
    stopped(reason: StopReason): QueueState<TSuite>;
}
