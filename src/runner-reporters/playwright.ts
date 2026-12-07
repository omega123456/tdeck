import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { ProgressCounter } from './progress-counter.ts';

export type PlaywrightSuiteSummary = { allTests(): readonly unknown[] };
export type PlaywrightTestMeta = Pick<
  TestCase,
  'expectedStatus' | 'retries' | 'location'
>;
export type PlaywrightAttemptResult = Pick<TestResult, 'status' | 'retry'>;

const isFinalAttempt = (
  test: PlaywrightTestMeta,
  result: PlaywrightAttemptResult,
): boolean =>
  result.status === test.expectedStatus || result.retry >= test.retries;

export default class PlaywrightProgressReporter implements Reporter {
  readonly #progress = new ProgressCounter();

  printsToStdio(): boolean {
    return false;
  }

  onBegin(_config: unknown, suite: PlaywrightSuiteSummary): void {
    this.#progress.begin(suite.allTests().length);
  }

  onTestEnd(test: PlaywrightTestMeta, result: PlaywrightAttemptResult): void {
    if (!isFinalAttempt(test, result)) return;
    this.#progress.advance(test.location.file);
  }
}
