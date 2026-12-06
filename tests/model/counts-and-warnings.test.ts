import { expect, test } from 'vitest';
import {
  addCounts,
  countOutcomes,
  emptyCounts,
  ranNoTests,
  totalTests,
} from '../../src/model/counts.ts';
import { failureIn } from '../../src/model/failure.ts';
import { scopeHidesSuites } from '../../src/model/run.ts';
import {
  COVERAGE_REPORT_MISSING,
  coverageReportMissing,
  totalWarnings,
  warningsByLabel,
} from '../../src/model/warning.ts';
import { ACT_LABEL, sampleWarning } from '../builders.ts';

const THREE_WARNINGS = 3;
const FIVE_TESTS = 5;

test('outcomes are counted per kind and counts add up', () => {
  const counts = countOutcomes([
    'passed',
    'passed',
    'failed',
    'flaky',
    'skipped',
  ]);
  expect(counts).toEqual({ passed: 2, failed: 1, flaky: 1, skipped: 1 });
  expect(addCounts(counts, countOutcomes(['passed']))).toEqual({
    passed: 3,
    failed: 1,
    flaky: 1,
    skipped: 1,
  });
  expect(totalTests(counts)).toBe(FIVE_TESTS);
  expect(ranNoTests(counts)).toBe(false);
  expect(ranNoTests(emptyCounts())).toBe(true);
});

test('a test failure gains its suite', () => {
  const failure = failureIn('billing', {
    location: null,
    test: 'it rounds totals',
    message: ['expected 10.0'],
  });
  expect(failure).toEqual({
    suite: 'billing',
    location: null,
    test: 'it rounds totals',
    message: ['expected 10.0'],
  });
});

test('a missing coverage report is a file-less warning carrying the expected path', () => {
  const warning = coverageReportMissing({
    suite: 'core',
    expectedPath: 'test-results/core-coverage.json',
  });
  expect(warning).toEqual({
    label: COVERAGE_REPORT_MISSING,
    suite: 'core',
    file: null,
    count: 1,
    detail: 'expected test-results/core-coverage.json',
  });
});

test('warnings are grouped by label and totalled by count', () => {
  const missing = coverageReportMissing({
    suite: 'core',
    expectedPath: 'x.json',
  });
  const warnings = [sampleWarning(THREE_WARNINGS), missing];
  expect(totalWarnings(warnings)).toBe(THREE_WARNINGS + 1);
  const grouped = warningsByLabel(warnings);
  expect([...grouped.keys()]).toEqual([ACT_LABEL, COVERAGE_REPORT_MISSING]);
  expect(grouped.get(ACT_LABEL)).toEqual([sampleWarning(THREE_WARNINGS)]);
  expect(grouped.get(COVERAGE_REPORT_MISSING)).toEqual([missing]);
});

test('the scope hides suites only when fewer are selected than configured', () => {
  const filters = { suites: [], tags: [], excludeTags: ['slow'] };
  expect(
    scopeHidesSuites({ selected: 1, total: FIVE_TESTS, filters: filters }),
  ).toBe(true);
  expect(scopeHidesSuites({ selected: 1, total: 1, filters: filters })).toBe(
    false,
  );
});
