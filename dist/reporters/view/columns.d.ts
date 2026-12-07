import { type ProgressReading } from '../../model/progress.ts';
import { type SuiteIdentity, type SuiteResult } from '../../model/run.ts';
import { SuiteState, type FinishedSuiteState } from '../../model/suite-state.ts';
import { type StyledLine } from './format.ts';
import type { GlyphSet } from './glyphs.ts';
export declare const MAX_PANEL_WIDTH = 72;
export declare const MAX_TITLE_WIDTH = 32;
export declare const MAX_NAME_WIDTH = 14;
export declare const MAX_RUNNER_WIDTH = 12;
export declare const DROP_RUNNER_BELOW = 60;
export declare const PERCENT_ONLY_BELOW = 44;
export declare const WIDE_BAR_CELLS = 16;
export declare const NARROW_BAR_CELLS = 8;
export declare const panelWidthFor: (columns: number) => number;
export declare const showsRunner: (panelWidth: number) => boolean;
export declare const showsBar: (panelWidth: number) => boolean;
export declare const barCellsFor: (panelWidth: number) => number;
export interface ColumnWidths {
    readonly name: number;
    readonly runner: number;
}
export declare function columnWidthsFor(suites: readonly SuiteIdentity[], panelWidth: number): ColumnWidths;
export declare const runningPercent: (done: number, total: number) => number;
export declare const clampedPercent: (percent: number) => number;
export declare function progressBar(percent: number, glyphs: GlyphSet, cells: number): StyledLine;
export declare function progressDetail(reading: ProgressReading | null, glyphs: GlyphSet, panelWidth: number): StyledLine;
export interface TableRowInput {
    readonly state: SuiteState;
    readonly name: string;
    readonly runner: string;
    readonly detail: StyledLine;
    readonly time: string | null;
}
export interface RowLayout {
    readonly widths: ColumnWidths;
    readonly panelWidth: number;
    readonly glyphs: GlyphSet;
    readonly frame: number;
}
export declare function formatTableRow(row: TableRowInput, layout: RowLayout): StyledLine;
export declare function headerLine(title: string, right: StyledLine, layout: {
    readonly panelWidth: number;
    readonly ellipsis: string;
}): StyledLine;
export declare function finishedSuiteDetail(result: SuiteResult, state: FinishedSuiteState): StyledLine;
export declare function finishedSuiteTime(result: SuiteResult): string | null;
