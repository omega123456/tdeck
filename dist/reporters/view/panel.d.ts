import { type TerminalSize } from '../../plugins/contracts.ts';
import { type StyledLine } from './format.ts';
import type { GlyphSet } from './glyphs.ts';
import { PanelState } from './panel-state.ts';
export { PanelState, type PanelRow } from './panel-state.ts';
export declare const MIN_LIVE_ROWS = 8;
export declare const SPINNER_INTERVAL_MS = 80;
export interface RenderPanelOptions {
    readonly title: string;
    readonly logsDir: string;
    readonly size: TerminalSize;
    readonly glyphs: GlyphSet;
    readonly now: Date;
}
export declare function renderPanel(state: PanelState, options: RenderPanelOptions): StyledLine[];
