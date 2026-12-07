import type { Reporter, TestModule, TestSpecification } from 'vitest/node';
import { ProgressCounter } from './progress-counter.ts';

export type VitestFinishedModule = Pick<TestModule, 'moduleId'>;

export default class VitestProgressReporter implements Reporter {
  readonly #progress = new ProgressCounter();

  onTestRunStart(specifications: ReadonlyArray<TestSpecification>): void {
    this.#progress.begin(specifications.length);
  }

  onTestModuleEnd(testModule: VitestFinishedModule): void {
    this.#progress.advance(testModule.moduleId);
  }
}
