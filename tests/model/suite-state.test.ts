import { expect, test } from 'vitest';
import { countOutcomes, emptyCounts } from '../../src/model/counts.ts';
import {
  coverageAgainst,
  coverageNoReport,
  coverageSkipped,
} from '../../src/model/coverage.ts';
import {
  NotRunReason,
  notRunResult,
  SuiteTermination,
} from '../../src/model/run.ts';
import { SuiteState, suiteState } from '../../src/model/suite-state.ts';
import { coverageReportMissing } from '../../src/model/warning.ts';
import { ranWith, resultWith, sampleWarning } from '../builders.ts';

const LINES_GATE = 90;
const LINES_BELOW_GATE = 80;
const FAILING_EXIT_CODE = 1;

test('a finished suite passes, fails on exit code or failing tests, and warns on warnings or no tests', () => {
  expect(suiteState(resultWith())).toBe(SuiteState.passed);
  expect(
    suiteState(
      resultWith({ execution: ranWith({ exitCode: FAILING_EXIT_CODE }) }),
    ),
  ).toBe(SuiteState.failed);
  expect(suiteState(resultWith({ counts: countOutcomes(['failed']) }))).toBe(
    SuiteState.failed,
  );
  expect(suiteState(resultWith({ warnings: [sampleWarning(1)] }))).toBe(
    SuiteState.warned,
  );
  expect(suiteState(resultWith({ counts: emptyCounts() }))).toBe(
    SuiteState.warned,
  );
});

test('a missed coverage gate fails the suite while a missing report only warns', () => {
  const belowGate = coverageAgainst({
    gates: { lines: LINES_GATE },
    summary: { totals: { lines: LINES_BELOW_GATE }, files: [] },
  });
  expect(suiteState(resultWith({ coverage: belowGate }))).toBe(
    SuiteState.failed,
  );
  const missingReport = resultWith({
    coverage: coverageNoReport,
    warnings: [
      coverageReportMissing({
        suite: 'core',
        expectedPath: 'test-results/core-coverage.json',
      }),
    ],
  });
  expect(suiteState(missingReport)).toBe(SuiteState.warned);
  expect(suiteState(resultWith({ coverage: coverageNoReport }))).toBe(
    SuiteState.warned,
  );
  expect(suiteState(resultWith({ coverage: coverageSkipped }))).toBe(
    SuiteState.passed,
  );
});

test('not run outranks interrupted, interrupted and cancelled outrank failed, failed outranks warned', () => {
  const failingAndWarning = {
    counts: countOutcomes(['failed']),
    warnings: [sampleWarning(1)],
  };
  expect(suiteState(notRunResult(NotRunReason.bail))).toBe(SuiteState.notRun);
  expect(suiteState(notRunResult(NotRunReason.interrupt))).toBe(
    SuiteState.notRun,
  );
  const interrupted = resultWith({
    ...failingAndWarning,
    execution: ranWith({
      exitCode: FAILING_EXIT_CODE,
      termination: SuiteTermination.interrupted,
    }),
  });
  expect(suiteState(interrupted)).toBe(SuiteState.interrupted);
  const cancelled = resultWith({
    ...failingAndWarning,
    execution: ranWith({
      exitCode: FAILING_EXIT_CODE,
      termination: SuiteTermination.cancelled,
    }),
  });
  expect(suiteState(cancelled)).toBe(SuiteState.cancelled);
  expect(suiteState(resultWith(failingAndWarning))).toBe(SuiteState.failed);
});

test('a not-run result carries its reason and no execution details', () => {
  const result = notRunResult(NotRunReason.interrupt);
  expect(result.execution).toEqual({
    kind: 'not run',
    reason: 'stopped by Ctrl-C',
  });
  expect(result.counts).toEqual(emptyCounts());
  expect(result.coverage.status).toBe('not configured');
});
