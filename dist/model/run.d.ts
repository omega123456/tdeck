import type { NormalizedInterval } from 'date-fns';
import { type Counts } from './counts.ts';
import { type CoverageEvaluation } from './coverage.ts';
import type { Failure } from './failure.ts';
import type { Warning } from './warning.ts';
export type TimeInterval = NormalizedInterval;
export interface SuiteIdentity {
    readonly key: string;
    readonly name: string;
    readonly runner: string;
}
export declare const NotRunReason: {
    readonly bail: "stopped by bail";
    readonly interrupt: "stopped by Ctrl-C";
};
export type NotRunReason = (typeof NotRunReason)[keyof typeof NotRunReason];
export declare const SuiteTermination: {
    readonly cancelled: "cancelled";
    readonly interrupted: "interrupted";
};
export type SuiteTermination = (typeof SuiteTermination)[keyof typeof SuiteTermination];
export declare const ExecutionKind: {
    readonly ran: "ran";
    readonly notRun: "not run";
};
export interface SuiteRan {
    readonly kind: typeof ExecutionKind.ran;
    readonly exitCode: number;
    readonly interval: TimeInterval;
    readonly logPath: string;
    readonly termination: SuiteTermination | null;
}
export interface SuiteNotRun {
    readonly kind: typeof ExecutionKind.notRun;
    readonly reason: NotRunReason;
}
export type SuiteExecution = SuiteRan | SuiteNotRun;
export interface SuiteResult {
    readonly counts: Counts;
    readonly failures: readonly Failure[];
    readonly warnings: readonly Warning[];
    readonly coverage: CoverageEvaluation;
    readonly execution: SuiteExecution;
}
export declare const notRunResult: (reason: NotRunReason) => SuiteResult;
export interface SelectionFilters {
    readonly suites: readonly string[];
    readonly tags: readonly string[];
    readonly excludeTags: readonly string[];
}
export declare const NO_FILTERS: SelectionFilters;
export interface ScopeInfo {
    readonly selected: number;
    readonly total: number;
    readonly filters: SelectionFilters;
}
export declare const scopeHidesSuites: (scope: ScopeInfo) => boolean;
export interface BailInfo {
    readonly triggerSuite: string;
    readonly failureCount: number;
    readonly cancelledCount: number;
    readonly notRunCount: number;
}
export interface RunEntry {
    readonly suite: SuiteIdentity;
    readonly result: SuiteResult;
}
export interface RunResult {
    readonly entries: readonly RunEntry[];
    readonly interval: TimeInterval;
    readonly interrupted: boolean;
    readonly scope: ScopeInfo;
    readonly bail: BailInfo | null;
}
