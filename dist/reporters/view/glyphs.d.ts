import { SuiteState } from '../../model/suite-state.ts';
import { Charset } from '../../plugins/contracts.ts';
export type TextStyle = 'bold' | 'green' | 'red' | 'yellow' | 'cyan' | 'dim';
export interface GlyphSet {
    readonly queued: string;
    readonly spinner: readonly string[];
    readonly passed: string;
    readonly failed: string;
    readonly warned: string;
    readonly cancelled: string;
    readonly notRun: string;
    readonly interrupted: string;
    readonly rule: string;
    readonly barFilled: string;
    readonly barEmpty: string;
    readonly ellipsis: string;
}
export declare const glyphsFor: (charset: Charset) => GlyphSet;
export declare const stateGlyph: (glyphs: GlyphSet, state: SuiteState, frame?: number) => string;
export declare const stateStyles: (state: SuiteState) => readonly TextStyle[];
export declare function charsetFor(env: Readonly<Record<string, string | undefined>>, platform?: NodeJS.Platform): Charset;
