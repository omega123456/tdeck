import { ProgressCounter } from "./progress-counter.js";
export default class JestProgressReporter {
    #progress = new ProgressCounter();
    onRunStart(results) {
        this.#progress.begin(results.numTotalTestSuites);
    }
    onTestFileResult(test) {
        this.#progress.advance(test.path);
    }
    getLastError() {
        return undefined;
    }
}
