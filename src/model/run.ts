import type { NormalizedInterval } from 'date-fns';
import { emptyCounts, type Counts } from './counts.ts';
import { coverageNotConfigured, type CoverageEvaluation } from './coverage.ts';
import type { Failure } from './failure.ts';
import type { Warning } from './warning.ts';

export type TimeInterval = NormalizedInterval;

export interface SuiteIdentity {
  readonly key: string;
  readonly name: string;
  readonly runner: string;
}

export const NotRunReason = {
  bail: 'stopped by bail',
  interrupt: 'stopped by Ctrl-C',
} as const;

export type NotRunReason = (typeof NotRunReason)[keyof typeof NotRunReason];

export const SuiteTermination = {
  cancelled: 'cancelled',
  interrupted: 'interrupted',
} as const;

export type SuiteTermination =
  (typeof SuiteTermination)[keyof typeof SuiteTermination];

export const ExecutionKind = {
  ran: 'ran',
  notRun: 'not run',
} as const;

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

export const notRunResult = (reason: NotRunReason): SuiteResult => ({
  counts: emptyCounts(),
  failures: [],
  warnings: [],
  coverage: coverageNotConfigured,
  execution: { kind: ExecutionKind.notRun, reason: reason },
});

export interface SelectionFilters {
  readonly suites: readonly string[];
  readonly tags: readonly string[];
  readonly excludeTags: readonly string[];
}

export const NO_FILTERS: SelectionFilters = {
  suites: [],
  tags: [],
  excludeTags: [],
};

export interface ScopeInfo {
  readonly selected: number;
  readonly total: number;
  readonly filters: SelectionFilters;
}

export const scopeHidesSuites = (scope: ScopeInfo): boolean =>
  scope.selected < scope.total;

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
