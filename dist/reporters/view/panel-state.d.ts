import type { ProgressReading } from '../../model/progress.ts';
import { NotRunReason, type SuiteIdentity, type SuiteResult } from '../../model/run.ts';
import { SuiteState } from '../../model/suite-state.ts';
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
export declare class PanelState {
    #private;
    readonly rows: readonly PanelRow[];
    readonly startedAt: Date;
    readonly stopReason: StopReason | null;
    readonly cancelsRunning: boolean;
    readonly frame: number;
    private constructor();
    static start(suites: readonly SuiteIdentity[], startedAt: Date): PanelState;
    suiteStarted(suite: SuiteIdentity, startedAt: Date): PanelState;
    suiteProgress(suite: SuiteIdentity, reading: ProgressReading): PanelState;
    suiteFinished(suite: SuiteIdentity, result: SuiteResult): PanelState;
    stopping(reason: StopReason, cancelsRunning: boolean): PanelState;
    tick(): PanelState;
}
