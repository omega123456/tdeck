import type { Reporter, TestSpecification } from 'vitest/node';
import { ProgressCounter } from './progress-counter.ts';

export default class VitestProgressReporter implements Reporter {
  readonly #progress = new ProgressCounter();

  onTestRunStart(specifications: ReadonlyArray<TestSpecification>): void {
    this.#progress.begin(specifications.length);
  }

  onTestModuleEnd(): void {
    this.#progress.advance();
  }
}
