import type { AggregatedResult, Reporter, Test } from '@jest/reporters';
import { ProgressCounter } from './progress-counter.ts';

export type JestRunSummary = Pick<AggregatedResult, 'numTotalTestSuites'>;
export type JestFinishedFile = Pick<Test, 'path'>;

export default class JestProgressReporter implements Reporter {
  readonly #progress = new ProgressCounter();

  onRunStart(results: JestRunSummary): void {
    this.#progress.begin(results.numTotalTestSuites);
  }

  onTestFileResult(test: JestFinishedFile): void {
    this.#progress.advance(test.path);
  }

  getLastError(): undefined {
    return undefined;
  }
}
