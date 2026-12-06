import { Writable } from 'node:stream';
import { styleText } from 'node:util';
import { differenceInMilliseconds, intervalToDuration } from 'date-fns';
import { stateGlyph, stateStyles, } from "./glyphs.js";
const SPACE = ' ';
const DOUBLE_SPACE = '  ';
const TWO_DIGITS = 2;
const ZERO_PAD = '0';
const DUMB_TERM = 'dumb';
export const segment = (text, ...styles) => ({
    text: text,
    styles: styles,
});
export const glyphSegment = (glyphs, state, frame = 0) => ({
    text: stateGlyph(glyphs, state, frame),
    styles: stateStyles(state),
});
export const charLength = (text) => [...text].length;
export const lineLength = (line) => line.reduce((total, part) => total + charLength(part.text), 0);
export const padEnd = (text, width) => text + SPACE.repeat(Math.max(0, width - charLength(text)));
export function truncateEnd(text, width, ellipsis) {
    const chars = [...text];
    if (chars.length <= width)
        return text;
    if (width <= 1)
        return ellipsis.slice(0, width);
    return `${chars.slice(0, width - 1).join('')}${ellipsis}`;
}
export function truncateStart(text, width, ellipsis) {
    const chars = [...text];
    if (chars.length <= width)
        return text;
    if (width <= 1)
        return ellipsis.slice(0, width);
    return `${ellipsis}${chars.slice(chars.length - width + 1).join('')}`;
}
export function spread(left, right, width) {
    const gap = Math.max(1, width - lineLength(left) - lineLength(right));
    return [...left, segment(SPACE.repeat(gap)), ...right];
}
export const ruleLine = (glyphs, width) => [
    segment(glyphs.rule.repeat(width), 'dim'),
];
function truncatedTail(part, remaining, ellipsis) {
    if (remaining <= 0)
        return [];
    return [
        {
            text: truncateEnd(part.text, remaining, ellipsis),
            styles: part.styles,
        },
    ];
}
export function fitLine(line, width, ellipsis) {
    const fitted = [];
    let remaining = width;
    for (const part of line) {
        const length = charLength(part.text);
        if (length > remaining) {
            return [...fitted, ...truncatedTail(part, remaining, ellipsis)];
        }
        fitted.push(part);
        remaining -= length;
    }
    return fitted;
}
const padTwo = (value) => String(value).padStart(TWO_DIGITS, ZERO_PAD);
export function formatDuration(interval) {
    const milliseconds = Math.max(0, differenceInMilliseconds(interval.end, interval.start));
    const duration = intervalToDuration({ start: 0, end: milliseconds });
    const hours = duration.hours ?? 0;
    const minutes = duration.minutes ?? 0;
    const seconds = duration.seconds ?? 0;
    if (hours > 0)
        return `${hours}h ${padTwo(minutes)}m ${padTwo(seconds)}s`;
    if (minutes > 0)
        return `${minutes}m ${padTwo(seconds)}s`;
    return `${seconds}s`;
}
export function countsSegments(counts) {
    const parts = [segment(`${counts.passed} passed`, 'green')];
    if (counts.failed > 0) {
        parts.push(segment(`${DOUBLE_SPACE}${counts.failed} failed`, 'red'));
    }
    if (counts.flaky > 0) {
        parts.push(segment(`${DOUBLE_SPACE}${counts.flaky} flaky`, 'yellow'));
    }
    if (counts.skipped > 0) {
        parts.push(segment(`${DOUBLE_SPACE}${counts.skipped} skipped`));
    }
    return parts;
}
export function countsPlainText(counts) {
    const parts = [`${counts.passed} passed`];
    if (counts.failed > 0)
        parts.push(`${counts.failed} failed`);
    if (counts.flaky > 0)
        parts.push(`${counts.flaky} flaky`);
    if (counts.skipped > 0)
        parts.push(`${counts.skipped} skipped`);
    return parts.join(', ');
}
const noColorDisabled = (env) => env.NO_COLOR !== undefined && env.NO_COLOR.length > 0;
const isDumbTerm = (env) => env.TERM === DUMB_TERM;
const streamAllowsColor = (stream, env) => stream.isTTY === true && !noColorDisabled(env) && !isDumbTerm(env);
export const plainPainter = {
    paint: (text) => text,
};
function styleForStream(stream, styles, text) {
    const format = [...styles];
    if (stream instanceof Writable) {
        return styleText(format, text, { stream: stream, validateStream: true });
    }
    return styleText(format, text, { validateStream: false });
}
export function painterFor(stream, env) {
    if (!streamAllowsColor(stream, env))
        return plainPainter;
    return {
        paint: (text, styles) => {
            if (styles.length === 0)
                return text;
            return styleForStream(stream, styles, text);
        },
    };
}
export function renderStyledLine(line, painter, fit) {
    const ready = fit === undefined ? line : fitLine(line, fit.width, fit.ellipsis);
    return ready.map((part) => painter.paint(part.text, part.styles)).join('');
}
export const plainTextOf = (line) => line.map((part) => part.text).join('');
