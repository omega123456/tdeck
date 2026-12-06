import { ProgressCounter } from "./progress-counter.js";
export default class JestProgressReporter {
    #progress = new ProgressCounter();
    onRunStart(results) {
        this.#progress.begin(results.numTotalTestSuites);
    }
    onTestFileResult() {
        this.#progress.advance();
    }
    getLastError() {
        return undefined;
    }
}
