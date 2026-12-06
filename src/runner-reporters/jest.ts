import type { AggregatedResult, Reporter } from '@jest/reporters';
import { ProgressCounter } from './progress-counter.ts';

export type JestRunSummary = Pick<AggregatedResult, 'numTotalTestSuites'>;

export default class JestProgressReporter implements Reporter {
  readonly #progress = new ProgressCounter();

  onRunStart(results: JestRunSummary): void {
    this.#progress.begin(results.numTotalTestSuites);
  }

  onTestFileResult(): void {
    this.#progress.advance();
  }

  getLastError(): undefined {
    return undefined;
  }
}
