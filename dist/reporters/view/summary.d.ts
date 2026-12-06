import type { RunResult } from '../../model/run.ts';
import { type StyledLine } from './format.ts';
import type { GlyphSet } from './glyphs.ts';
export { metricText, renderDetailBlocks, type DetailRenderOptions, } from './summary-details.ts';
export interface SummaryPaths {
    readonly projectRoot: string;
    readonly outputDir: string;
}
export declare const relativeLogsDir: ({ projectRoot, outputDir, }: SummaryPaths) => string;
export declare const relativeReportPath: ({ projectRoot, outputDir, }: SummaryPaths) => string;
export interface SummaryRenderOptions extends SummaryPaths {
    readonly title: string;
    readonly failOnWarnings: boolean;
    readonly glyphs: GlyphSet;
    readonly columns: number;
}
export declare function renderSummary(run: RunResult, options: SummaryRenderOptions): StyledLine[];
