import { ranNoTests } from "./counts.js";
import { coverageFailed, CoverageStatus } from "./coverage.js";
import { ExecutionKind } from "./run.js";
export const SuiteState = {
    queued: 'queued',
    running: 'running',
    passed: 'passed',
    failed: 'failed',
    warned: 'warned',
    cancelled: 'cancelled',
    notRun: 'not run',
    interrupted: 'interrupted',
};
const exitedWithError = (execution) => execution.exitCode !== 0;
const hasFailedTests = (result) => result.counts.failed > 0;
const suiteFailed = (result, execution) => exitedWithError(execution) ||
    hasFailedTests(result) ||
    coverageFailed(result.coverage);
const hasWarnings = (result) => result.warnings.length > 0;
const missingCoverageReport = (result) => result.coverage.status === CoverageStatus.noReport;
const suiteWarned = (result) => hasWarnings(result) ||
    ranNoTests(result.counts) ||
    missingCoverageReport(result);
export function suiteState(result) {
    const execution = result.execution;
    if (execution.kind === ExecutionKind.notRun)
        return SuiteState.notRun;
    if (execution.termination !== null)
        return execution.termination;
    if (suiteFailed(result, execution))
        return SuiteState.failed;
    if (suiteWarned(result))
        return SuiteState.warned;
    return SuiteState.passed;
}
