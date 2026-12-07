import type { AggregatedResult, Reporter, Test } from '@jest/reporters';
export type JestRunSummary = Pick<AggregatedResult, 'numTotalTestSuites'>;
export type JestFinishedFile = Pick<Test, 'path'>;
export default class JestProgressReporter implements Reporter {
    #private;
    onRunStart(results: JestRunSummary): void;
    onTestFileResult(test: JestFinishedFile): void;
    getLastError(): undefined;
}
