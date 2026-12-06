import process from 'node:process';
import { SuiteState } from "../../model/suite-state.js";
import { Charset } from "../../plugins/contracts.js";
const UNICODE_GLYPHS = {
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
const ASCII_GLYPHS = {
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
const GLYPHS_BY_CHARSET = {
    [Charset.unicode]: UNICODE_GLYPHS,
    [Charset.ascii]: ASCII_GLYPHS,
};
const STATE_STYLES = {
    [SuiteState.queued]: ['dim'],
    [SuiteState.running]: ['cyan'],
    [SuiteState.passed]: ['green'],
    [SuiteState.failed]: ['red'],
    [SuiteState.warned]: ['yellow'],
    [SuiteState.cancelled]: [],
    [SuiteState.notRun]: [],
    [SuiteState.interrupted]: ['yellow'],
};
const STATE_GLYPH_GETTERS = {
    [SuiteState.queued]: (glyphs) => glyphs.queued,
    [SuiteState.running]: (glyphs, frame) => glyphs.spinner[frame % glyphs.spinner.length],
    [SuiteState.passed]: (glyphs) => glyphs.passed,
    [SuiteState.failed]: (glyphs) => glyphs.failed,
    [SuiteState.warned]: (glyphs) => glyphs.warned,
    [SuiteState.cancelled]: (glyphs) => glyphs.cancelled,
    [SuiteState.notRun]: (glyphs) => glyphs.notRun,
    [SuiteState.interrupted]: (glyphs) => glyphs.interrupted,
};
const WINDOWS = 'win32';
const XTERM_TERMS = new Set(['xterm', 'xterm-256color']);
export const glyphsFor = (charset) => GLYPHS_BY_CHARSET[charset];
export const stateGlyph = (glyphs, state, frame = 0) => STATE_GLYPH_GETTERS[state](glyphs, frame);
export const stateStyles = (state) => STATE_STYLES[state];
const hasModernWindowsTerminal = (env) => env.WT_SESSION !== undefined ||
    env.TERM_PROGRAM !== undefined ||
    (env.TERM !== undefined && XTERM_TERMS.has(env.TERM));
export function charsetFor(env, platform = process.platform) {
    if (platform !== WINDOWS)
        return Charset.unicode;
    return hasModernWindowsTerminal(env) ? Charset.unicode : Charset.ascii;
}
