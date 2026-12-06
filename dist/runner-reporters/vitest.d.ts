import type { Reporter, TestSpecification } from 'vitest/node';
export default class VitestProgressReporter implements Reporter {
    #private;
    onTestRunStart(specifications: ReadonlyArray<TestSpecification>): void;
    onTestModuleEnd(): void;
}
