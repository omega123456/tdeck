import type { ProgressReading } from '../../model/progress.ts';
import {
  NotRunReason,
  type SuiteIdentity,
  type SuiteResult,
} from '../../model/run.ts';
import { SuiteState, suiteState } from '../../model/suite-state.ts';
import { StopReason } from '../../plugins/contracts.ts';

export interface PanelRow {
  readonly suite: SuiteIdentity;
  readonly state: SuiteState;
  readonly startedAt: Date | null;
  readonly reading: ProgressReading | null;
  readonly result: SuiteResult | null;
  readonly finishedOrder: number | null;
  readonly notRunReason: NotRunReason | null;
}

const queuedRow = (suite: SuiteIdentity): PanelRow => ({
  suite: suite,
  state: SuiteState.queued,
  startedAt: null,
  reading: null,
  result: null,
  finishedOrder: null,
  notRunReason: null,
});

const stopNotRunReason = (reason: StopReason): NotRunReason =>
  reason === StopReason.interrupt ? NotRunReason.interrupt : NotRunReason.bail;

interface PanelSnapshot {
  readonly rows: readonly PanelRow[];
  readonly startedAt: Date;
  readonly stopReason: StopReason | null;
  readonly cancelsRunning: boolean;
  readonly frame: number;
  readonly finishCounter: number;
}

export class PanelState {
  readonly rows: readonly PanelRow[];
  readonly startedAt: Date;
  readonly stopReason: StopReason | null;
  readonly cancelsRunning: boolean;
  readonly frame: number;
  readonly #finishCounter: number;

  private constructor(snapshot: PanelSnapshot) {
    this.rows = snapshot.rows;
    this.startedAt = snapshot.startedAt;
    this.stopReason = snapshot.stopReason;
    this.cancelsRunning = snapshot.cancelsRunning;
    this.frame = snapshot.frame;
    this.#finishCounter = snapshot.finishCounter;
  }

  static start(suites: readonly SuiteIdentity[], startedAt: Date): PanelState {
    return new PanelState({
      rows: suites.map(queuedRow),
      startedAt: startedAt,
      stopReason: null,
      cancelsRunning: false,
      frame: 0,
      finishCounter: 0,
    });
  }

  suiteStarted(suite: SuiteIdentity, startedAt: Date): PanelState {
    return this.#mapRow(suite.key, (row) => ({
      ...row,
      state: SuiteState.running,
      startedAt: startedAt,
    }));
  }

  suiteProgress(suite: SuiteIdentity, reading: ProgressReading): PanelState {
    return this.#mapRow(suite.key, (row) => ({ ...row, reading: reading }));
  }

  suiteFinished(suite: SuiteIdentity, result: SuiteResult): PanelState {
    const order = this.#finishCounter + 1;
    const nextState = suiteState(result);
    return this.#with({
      finishCounter: order,
      rows: this.rows.map((row) =>
        row.suite.key === suite.key
          ? {
              ...row,
              state: nextState,
              result: result,
              finishedOrder: order,
            }
          : row,
      ),
    });
  }

  stopping(reason: StopReason, cancelsRunning: boolean): PanelState {
    const notRunReason = stopNotRunReason(reason);
    return this.#with({
      stopReason: reason,
      cancelsRunning: cancelsRunning,
      rows: this.rows.map((row) =>
        row.state === SuiteState.queued
          ? { ...row, state: SuiteState.notRun, notRunReason: notRunReason }
          : row,
      ),
    });
  }

  tick(): PanelState {
    return this.#with({ frame: this.frame + 1 });
  }

  #mapRow(key: string, update: (row: PanelRow) => PanelRow): PanelState {
    return this.#with({
      rows: this.rows.map((row) => (row.suite.key === key ? update(row) : row)),
    });
  }

  #with(changes: Partial<PanelSnapshot>): PanelState {
    return new PanelState({
      rows: changes.rows ?? this.rows,
      startedAt: changes.startedAt ?? this.startedAt,
      stopReason:
        changes.stopReason === undefined ? this.stopReason : changes.stopReason,
      cancelsRunning: changes.cancelsRunning ?? this.cancelsRunning,
      frame: changes.frame ?? this.frame,
      finishCounter: changes.finishCounter ?? this.#finishCounter,
    });
  }
}
