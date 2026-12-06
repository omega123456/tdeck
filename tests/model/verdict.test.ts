import { expect, test } from 'vitest';
import { countOutcomes } from '../../src/model/counts.ts';
import {
  NotRunReason,
  notRunResult,
  SuiteTermination,
  type RunEntry,
} from '../../src/model/run.ts';
import { VERDICTS, verdictOf } from '../../src/model/verdict.ts';
import {
  BACKEND,
  E2E,
  FRONTEND,
  ranWith,
  resultWith,
  runOf,
  sampleWarning,
} from '../builders.ts';

const INTERRUPTED_EXIT_CODE = 130;

const passed: RunEntry = { suite: FRONTEND, result: resultWith() };
const warned: RunEntry = {
  suite: FRONTEND,
  result: resultWith({ warnings: [sampleWarning(1)] }),
};
const failed: RunEntry = {
  suite: BACKEND,
  result: resultWith({ counts: countOutcomes(['passed', 'failed']) }),
};
const cancelled: RunEntry = {
  suite: E2E,
  result: resultWith({
    execution: ranWith({ termination: SuiteTermination.cancelled }),
  }),
};
const notRun: RunEntry = {
  suite: E2E,
  result: notRunResult(NotRunReason.bail),
};

test('every verdict maps to its exit code', () => {
  expect(VERDICTS.interrupted).toMatchObject({
    label: 'INTERRUPTED',
    exitCode: INTERRUPTED_EXIT_CODE,
  });
  expect(VERDICTS.failed).toMatchObject({ label: 'FAILED', exitCode: 1 });
  expect(VERDICTS.failedOnWarnings).toMatchObject({
    label: 'FAILED ON WARNINGS',
    exitCode: 1,
  });
  expect(VERDICTS.passedWithWarnings).toMatchObject({
    label: 'PASSED WITH WARNINGS',
    exitCode: 0,
  });
  expect(VERDICTS.passed).toMatchObject({ label: 'PASSED', exitCode: 0 });
});

test('with failOnWarnings false, warnings pass with warnings', () => {
  expect(verdictOf(runOf([passed]), false)).toBe(VERDICTS.passed);
  expect(verdictOf(runOf([passed, warned]), false)).toBe(
    VERDICTS.passedWithWarnings,
  );
  expect(verdictOf(runOf([warned, failed]), false)).toBe(VERDICTS.failed);
  expect(verdictOf(runOf([failed], { interrupted: true }), false)).toBe(
    VERDICTS.interrupted,
  );
});

test('with failOnWarnings true, warnings fail on warnings', () => {
  expect(verdictOf(runOf([passed]), true)).toBe(VERDICTS.passed);
  expect(verdictOf(runOf([passed, warned]), true)).toBe(
    VERDICTS.failedOnWarnings,
  );
  expect(verdictOf(runOf([warned, failed]), true)).toBe(VERDICTS.failed);
  expect(verdictOf(runOf([warned], { interrupted: true }), true)).toBe(
    VERDICTS.interrupted,
  );
});

test('a bail run with cancelled and not-run suites is decided by the failed suite', () => {
  const run = runOf([failed, cancelled, notRun], {
    bail: {
      triggerSuite: BACKEND.key,
      failureCount: 1,
      cancelledCount: 1,
      notRunCount: 1,
    },
  });
  expect(verdictOf(run, false)).toBe(VERDICTS.failed);
  expect(verdictOf(runOf([passed, notRun]), false)).toBe(VERDICTS.passed);
});
