var _a;
import { NotRunReason, } from "../../model/run.js";
import { SuiteState, suiteState } from "../../model/suite-state.js";
import { StopReason } from "../../plugins/contracts.js";
const queuedRow = (suite) => ({
    suite: suite,
    state: SuiteState.queued,
    startedAt: null,
    reading: null,
    result: null,
    finishedOrder: null,
    notRunReason: null,
});
const stopNotRunReason = (reason) => reason === StopReason.interrupt ? NotRunReason.interrupt : NotRunReason.bail;
export class PanelState {
    rows;
    startedAt;
    stopReason;
    cancelsRunning;
    frame;
    #finishCounter;
    constructor(snapshot) {
        this.rows = snapshot.rows;
        this.startedAt = snapshot.startedAt;
        this.stopReason = snapshot.stopReason;
        this.cancelsRunning = snapshot.cancelsRunning;
        this.frame = snapshot.frame;
        this.#finishCounter = snapshot.finishCounter;
    }
    static start(suites, startedAt) {
        return new _a({
            rows: suites.map(queuedRow),
            startedAt: startedAt,
            stopReason: null,
            cancelsRunning: false,
            frame: 0,
            finishCounter: 0,
        });
    }
    suiteStarted(suite, startedAt) {
        return this.#mapRow(suite.key, (row) => ({
            ...row,
            state: SuiteState.running,
            startedAt: startedAt,
        }));
    }
    suiteProgress(suite, reading) {
        return this.#mapRow(suite.key, (row) => ({ ...row, reading: reading }));
    }
    suiteFinished(suite, result) {
        const order = this.#finishCounter + 1;
        const nextState = suiteState(result);
        return this.#with({
            finishCounter: order,
            rows: this.rows.map((row) => row.suite.key === suite.key
                ? {
                    ...row,
                    state: nextState,
                    result: result,
                    finishedOrder: order,
                }
                : row),
        });
    }
    stopping(reason, cancelsRunning) {
        const notRunReason = stopNotRunReason(reason);
        return this.#with({
            stopReason: reason,
            cancelsRunning: cancelsRunning,
            rows: this.rows.map((row) => row.state === SuiteState.queued
                ? { ...row, state: SuiteState.notRun, notRunReason: notRunReason }
                : row),
        });
    }
    tick() {
        return this.#with({ frame: this.frame + 1 });
    }
    #mapRow(key, update) {
        return this.#with({
            rows: this.rows.map((row) => (row.suite.key === key ? update(row) : row)),
        });
    }
    #with(changes) {
        return new _a({
            rows: changes.rows ?? this.rows,
            startedAt: changes.startedAt ?? this.startedAt,
            stopReason: changes.stopReason === undefined ? this.stopReason : changes.stopReason,
            cancelsRunning: changes.cancelsRunning ?? this.cancelsRunning,
            frame: changes.frame ?? this.frame,
            finishCounter: changes.finishCounter ?? this.#finishCounter,
        });
    }
}
_a = PanelState;
