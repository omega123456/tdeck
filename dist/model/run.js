import { emptyCounts } from "./counts.js";
import { coverageNotConfigured } from "./coverage.js";
export const NotRunReason = {
    bail: 'stopped by bail',
    interrupt: 'stopped by Ctrl-C',
};
export const SuiteTermination = {
    cancelled: 'cancelled',
    interrupted: 'interrupted',
};
export const ExecutionKind = {
    ran: 'ran',
    notRun: 'not run',
};
export const notRunResult = (reason) => ({
    counts: emptyCounts(),
    failures: [],
    warnings: [],
    coverage: coverageNotConfigured,
    execution: { kind: ExecutionKind.notRun, reason: reason },
});
export const NO_FILTERS = {
    suites: [],
    tags: [],
    excludeTags: [],
};
export const scopeHidesSuites = (scope) => scope.selected < scope.total;
