import { ProgressCounter } from "./progress-counter.js";
export default class VitestProgressReporter {
    #progress = new ProgressCounter();
    onTestRunStart(specifications) {
        this.#progress.begin(specifications.length);
    }
    onTestModuleEnd(testModule) {
        this.#progress.advance(testModule.moduleId);
    }
}
