import type { AggregatedResult, Reporter } from '@jest/reporters';
export type JestRunSummary = Pick<AggregatedResult, 'numTotalTestSuites'>;
export default class JestProgressReporter implements Reporter {
    #private;
    onRunStart(results: JestRunSummary): void;
    onTestFileResult(): void;
    getLastError(): undefined;
}
