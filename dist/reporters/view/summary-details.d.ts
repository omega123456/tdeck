import { type CoverageMetric } from '../../model/coverage.ts';
import { type RunResult } from '../../model/run.ts';
import { type FinishedSuiteState } from '../../model/suite-state.ts';
import { type StyledLine } from './format.ts';
import type { GlyphSet } from './glyphs.ts';
export declare const NO_COVERAGE_STATES: ReadonlySet<FinishedSuiteState>;
export interface DetailRenderOptions {
    readonly glyphs: GlyphSet;
    readonly projectRoot: string;
    readonly logsDir: string;
    readonly truncate: boolean;
    readonly panelWidth: number | null;
}
export declare const metricText: (metric: CoverageMetric) => string;
export declare function renderDetailBlocks(run: RunResult, options: DetailRenderOptions): StyledLine[][];
