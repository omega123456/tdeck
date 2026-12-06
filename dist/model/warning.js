export const COVERAGE_REPORT_MISSING = 'coverage report missing';
export const warningInFile = (identity, fileWarning) => ({
    label: identity.label,
    suite: identity.suite,
    file: fileWarning.file,
    count: fileWarning.count,
    firstMessage: fileWarning.firstMessage,
});
export const coverageReportMissing = (missing) => ({
    label: COVERAGE_REPORT_MISSING,
    suite: missing.suite,
    file: null,
    count: 1,
    detail: `expected ${missing.expectedPath}`,
});
export const totalWarnings = (warnings) => warnings.reduce((sum, warning) => sum + warning.count, 0);
export const warningsByLabel = (warnings) => Map.groupBy(warnings, (warning) => warning.label);
