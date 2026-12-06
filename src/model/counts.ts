export interface Counts {
  readonly passed: number;
  readonly failed: number;
  readonly flaky: number;
  readonly skipped: number;
}

export type Outcome = keyof Counts;

export const emptyCounts = (): Counts => ({
  passed: 0,
  failed: 0,
  flaky: 0,
  skipped: 0,
});

const withOutcome = (counts: Counts, outcome: Outcome): Counts => ({
  ...counts,
  [outcome]: counts[outcome] + 1,
});

export const countOutcomes = (outcomes: readonly Outcome[]): Counts =>
  outcomes.reduce(withOutcome, emptyCounts());

export const addCounts = (left: Counts, right: Counts): Counts => ({
  passed: left.passed + right.passed,
  failed: left.failed + right.failed,
  flaky: left.flaky + right.flaky,
  skipped: left.skipped + right.skipped,
});

export const totalTests = (counts: Counts): number =>
  counts.passed + counts.failed + counts.flaky + counts.skipped;

export const ranNoTests = (counts: Counts): boolean => totalTests(counts) === 0;
