import type { Reporter, TestModule, TestSpecification } from 'vitest/node';
export type VitestFinishedModule = Pick<TestModule, 'moduleId'>;
export default class VitestProgressReporter implements Reporter {
    #private;
    onTestRunStart(specifications: ReadonlyArray<TestSpecification>): void;
    onTestModuleEnd(testModule: VitestFinishedModule): void;
}
