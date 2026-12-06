import process from 'node:process';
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

const UNICODE_GLYPHS: GlyphSet = {
  queued: '·',
  spinner: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
  passed: '✔',
  failed: '✖',
  warned: '▲',
  cancelled: '⊘',
  notRun: '−',
  interrupted: '■',
  rule: '─',
  barFilled: '█',
  barEmpty: '░',
  ellipsis: '…',
};

const ASCII_GLYPHS: GlyphSet = {
  queued: '.',
  spinner: ['|', '/', '-', '\\'],
  passed: '+',
  failed: 'x',
  warned: '!',
  cancelled: '/',
  notRun: '-',
  interrupted: '#',
  rule: '-',
  barFilled: '#',
  barEmpty: '-',
  ellipsis: '…',
};

const GLYPHS_BY_CHARSET: Readonly<Record<Charset, GlyphSet>> = {
  [Charset.unicode]: UNICODE_GLYPHS,
  [Charset.ascii]: ASCII_GLYPHS,
};

const STATE_STYLES: Readonly<Record<SuiteState, readonly TextStyle[]>> = {
  [SuiteState.queued]: ['dim'],
  [SuiteState.running]: ['cyan'],
  [SuiteState.passed]: ['green'],
  [SuiteState.failed]: ['red'],
  [SuiteState.warned]: ['yellow'],
  [SuiteState.cancelled]: [],
  [SuiteState.notRun]: [],
  [SuiteState.interrupted]: ['yellow'],
};

const STATE_GLYPH_GETTERS: Readonly<
  Record<SuiteState, (glyphs: GlyphSet, frame: number) => string>
> = {
  [SuiteState.queued]: (glyphs) => glyphs.queued,
  [SuiteState.running]: (glyphs, frame) =>
    glyphs.spinner[frame % glyphs.spinner.length],
  [SuiteState.passed]: (glyphs) => glyphs.passed,
  [SuiteState.failed]: (glyphs) => glyphs.failed,
  [SuiteState.warned]: (glyphs) => glyphs.warned,
  [SuiteState.cancelled]: (glyphs) => glyphs.cancelled,
  [SuiteState.notRun]: (glyphs) => glyphs.notRun,
  [SuiteState.interrupted]: (glyphs) => glyphs.interrupted,
};

const WINDOWS = 'win32';
const XTERM_TERMS = new Set(['xterm', 'xterm-256color']);

export const glyphsFor = (charset: Charset): GlyphSet =>
  GLYPHS_BY_CHARSET[charset];

export const stateGlyph = (
  glyphs: GlyphSet,
  state: SuiteState,
  frame = 0,
): string => STATE_GLYPH_GETTERS[state](glyphs, frame);

export const stateStyles = (state: SuiteState): readonly TextStyle[] =>
  STATE_STYLES[state];

const hasModernWindowsTerminal = (
  env: Readonly<Record<string, string | undefined>>,
): boolean =>
  env.WT_SESSION !== undefined ||
  env.TERM_PROGRAM !== undefined ||
  (env.TERM !== undefined && XTERM_TERMS.has(env.TERM));

export function charsetFor(
  env: Readonly<Record<string, string | undefined>>,
  platform: NodeJS.Platform = process.platform,
): Charset {
  if (platform !== WINDOWS) return Charset.unicode;
  return hasModernWindowsTerminal(env) ? Charset.unicode : Charset.ascii;
}
