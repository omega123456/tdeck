import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';
export type PlaywrightSuiteSummary = {
    allTests(): readonly unknown[];
};
export type PlaywrightTestMeta = Pick<TestCase, 'expectedStatus' | 'retries' | 'location'>;
export type PlaywrightAttemptResult = Pick<TestResult, 'status' | 'retry'>;
export default class PlaywrightProgressReporter implements Reporter {
    #private;
    printsToStdio(): boolean;
    onBegin(_config: unknown, suite: PlaywrightSuiteSummary): void;
    onTestEnd(test: PlaywrightTestMeta, result: PlaywrightAttemptResult): void;
}
