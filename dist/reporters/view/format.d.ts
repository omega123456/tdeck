import type { Counts } from '../../model/counts.ts';
import type { TimeInterval } from '../../model/run.ts';
import type { SuiteState } from '../../model/suite-state.ts';
import type { OutputStream } from '../../plugins/contracts.ts';
import { type GlyphSet, type TextStyle } from './glyphs.ts';
export interface Segment {
    readonly text: string;
    readonly styles: readonly TextStyle[];
}
export type StyledLine = readonly Segment[];
export declare const segment: (text: string, ...styles: TextStyle[]) => Segment;
export declare const glyphSegment: (glyphs: GlyphSet, state: SuiteState, frame?: number) => Segment;
export declare const charLength: (text: string) => number;
export declare const lineLength: (line: StyledLine) => number;
export declare const padEnd: (text: string, width: number) => string;
export declare function truncateEnd(text: string, width: number, ellipsis: string): string;
export declare function truncateStart(text: string, width: number, ellipsis: string): string;
export declare function spread(left: StyledLine, right: StyledLine, width: number): StyledLine;
export declare const ruleLine: (glyphs: GlyphSet, width: number) => StyledLine;
export declare function fitLine(line: StyledLine, width: number, ellipsis: string): StyledLine;
export declare function formatDuration(interval: TimeInterval): string;
export declare function countsSegments(counts: Counts): StyledLine;
export declare function countsPlainText(counts: Counts): string;
export interface Painter {
    paint(text: string, styles: readonly TextStyle[]): string;
}
export declare const plainPainter: Painter;
export declare function painterFor(stream: OutputStream, env: Readonly<Record<string, string | undefined>>): Painter;
export declare function renderStyledLine(line: StyledLine, painter: Painter, fit?: {
    readonly width: number;
    readonly ellipsis: string;
}): string;
export declare const plainTextOf: (line: StyledLine) => string;
