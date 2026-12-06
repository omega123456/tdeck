import { type SuiteResult } from './run.ts';
export declare const SuiteState: {
    readonly queued: "queued";
    readonly running: "running";
    readonly passed: "passed";
    readonly failed: "failed";
    readonly warned: "warned";
    readonly cancelled: "cancelled";
    readonly notRun: "not run";
    readonly interrupted: "interrupted";
};
export type SuiteState = (typeof SuiteState)[keyof typeof SuiteState];
export type FinishedSuiteState = Exclude<SuiteState, typeof SuiteState.queued | typeof SuiteState.running>;
export declare function suiteState(result: SuiteResult): FinishedSuiteState;
