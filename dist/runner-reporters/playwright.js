import { ProgressCounter } from "./progress-counter.js";
const isFinalAttempt = (test, result) => result.status === test.expectedStatus || result.retry >= test.retries;
export default class PlaywrightProgressReporter {
    #progress = new ProgressCounter();
    printsToStdio() {
        return false;
    }
    onBegin(_config, suite) {
        this.#progress.begin(suite.allTests().length);
    }
    onTestEnd(test, result) {
        if (!isFinalAttempt(test, result))
            return;
        this.#progress.advance(test.location.file);
    }
}
