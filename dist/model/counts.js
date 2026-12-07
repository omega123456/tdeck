export const emptyCounts = () => ({
    passed: 0,
    failed: 0,
    flaky: 0,
    skipped: 0,
});
const withOutcome = (counts, outcome) => ({
    ...counts,
    [outcome]: counts[outcome] + 1,
});
export const countOutcomes = (outcomes) => outcomes.reduce(withOutcome, emptyCounts());
export const addCounts = (left, right) => ({
    passed: left.passed + right.passed,
    failed: left.failed + right.failed,
    flaky: left.flaky + right.flaky,
    skipped: left.skipped + right.skipped,
});
export const totalTests = (counts) => counts.passed + counts.failed + counts.flaky + counts.skipped;
export const ranNoTests = (counts) => totalTests(counts) === 0;
