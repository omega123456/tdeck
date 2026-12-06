import { ranNoTests } from './counts.ts';
import { coverageFailed, CoverageStatus } from './coverage.ts';
import { ExecutionKind, type SuiteResult, type SuiteRan } from './run.ts';

export const SuiteState = {
  queued: 'queued',
  running: 'running',
  passed: 'passed',
  failed: 'failed',
  warned: 'warned',
  cancelled: 'cancelled',
  notRun: 'not run',
  interrupted: 'interrupted',
} as const;

export type SuiteState = (typeof SuiteState)[keyof typeof SuiteState];

export type FinishedSuiteState = Exclude<
  SuiteState,
  typeof SuiteState.queued | typeof SuiteState.running
>;

const exitedWithError = (execution: SuiteRan): boolean =>
  execution.exitCode !== 0;

const hasFailedTests = (result: SuiteResult): boolean =>
  result.counts.failed > 0;

const suiteFailed = (result: SuiteResult, execution: SuiteRan): boolean =>
  exitedWithError(execution) ||
  hasFailedTests(result) ||
  coverageFailed(result.coverage);

const hasWarnings = (result: SuiteResult): boolean =>
  result.warnings.length > 0;

const missingCoverageReport = (result: SuiteResult): boolean =>
  result.coverage.status === CoverageStatus.noReport;

const suiteWarned = (result: SuiteResult): boolean =>
  hasWarnings(result) ||
  ranNoTests(result.counts) ||
  missingCoverageReport(result);

export function suiteState(result: SuiteResult): FinishedSuiteState {
  const execution = result.execution;
  if (execution.kind === ExecutionKind.notRun) return SuiteState.notRun;
  if (execution.termination !== null) return execution.termination;
  if (suiteFailed(result, execution)) return SuiteState.failed;
  if (suiteWarned(result)) return SuiteState.warned;
  return SuiteState.passed;
}
