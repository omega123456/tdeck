import { Writable } from 'node:stream';
import { styleText } from 'node:util';
import { differenceInMilliseconds, intervalToDuration } from 'date-fns';
import type { Counts } from '../../model/counts.ts';
import type { TimeInterval } from '../../model/run.ts';
import type { SuiteState } from '../../model/suite-state.ts';
import type { OutputStream } from '../../plugins/contracts.ts';
import {
  stateGlyph,
  stateStyles,
  type GlyphSet,
  type TextStyle,
} from './glyphs.ts';

const SPACE = ' ';
const DOUBLE_SPACE = '  ';
const TWO_DIGITS = 2;
const ZERO_PAD = '0';
const DUMB_TERM = 'dumb';

export interface Segment {
  readonly text: string;
  readonly styles: readonly TextStyle[];
}

export type StyledLine = readonly Segment[];

export const segment = (text: string, ...styles: TextStyle[]): Segment => ({
  text: text,
  styles: styles,
});

export const glyphSegment = (
  glyphs: GlyphSet,
  state: SuiteState,
  frame = 0,
): Segment => ({
  text: stateGlyph(glyphs, state, frame),
  styles: stateStyles(state),
});

export const charLength = (text: string): number => [...text].length;

export const lineLength = (line: StyledLine): number =>
  line.reduce((total, part) => total + charLength(part.text), 0);

export const padEnd = (text: string, width: number): string =>
  text + SPACE.repeat(Math.max(0, width - charLength(text)));

export function truncateEnd(
  text: string,
  width: number,
  ellipsis: string,
): string {
  const chars = [...text];
  if (chars.length <= width) return text;
  if (width <= 1) return ellipsis.slice(0, width);
  return `${chars.slice(0, width - 1).join('')}${ellipsis}`;
}

export function truncateStart(
  text: string,
  width: number,
  ellipsis: string,
): string {
  const chars = [...text];
  if (chars.length <= width) return text;
  if (width <= 1) return ellipsis.slice(0, width);
  return `${ellipsis}${chars.slice(chars.length - width + 1).join('')}`;
}

export function spread(
  left: StyledLine,
  right: StyledLine,
  width: number,
): StyledLine {
  const gap = Math.max(1, width - lineLength(left) - lineLength(right));
  return [...left, segment(SPACE.repeat(gap)), ...right];
}

export const ruleLine = (glyphs: GlyphSet, width: number): StyledLine => [
  segment(glyphs.rule.repeat(width), 'dim'),
];

function truncatedTail(
  part: Segment,
  remaining: number,
  ellipsis: string,
): Segment[] {
  if (remaining <= 0) return [];
  return [
    {
      text: truncateEnd(part.text, remaining, ellipsis),
      styles: part.styles,
    },
  ];
}

export function fitLine(
  line: StyledLine,
  width: number,
  ellipsis: string,
): StyledLine {
  const fitted: Segment[] = [];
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

const padTwo = (value: number): string =>
  String(value).padStart(TWO_DIGITS, ZERO_PAD);

export function formatDuration(interval: TimeInterval): string {
  const milliseconds = Math.max(
    0,
    differenceInMilliseconds(interval.end, interval.start),
  );
  const duration = intervalToDuration({ start: 0, end: milliseconds });
  const hours = duration.hours ?? 0;
  const minutes = duration.minutes ?? 0;
  const seconds = duration.seconds ?? 0;
  if (hours > 0) return `${hours}h ${padTwo(minutes)}m ${padTwo(seconds)}s`;
  if (minutes > 0) return `${minutes}m ${padTwo(seconds)}s`;
  return `${seconds}s`;
}

export function countsSegments(counts: Counts): StyledLine {
  const parts: Segment[] = [segment(`${counts.passed} passed`, 'green')];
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

export function countsPlainText(counts: Counts): string {
  const parts: string[] = [`${counts.passed} passed`];
  if (counts.failed > 0) parts.push(`${counts.failed} failed`);
  if (counts.flaky > 0) parts.push(`${counts.flaky} flaky`);
  if (counts.skipped > 0) parts.push(`${counts.skipped} skipped`);
  return parts.join(', ');
}

export interface Painter {
  paint(text: string, styles: readonly TextStyle[]): string;
}

const noColorDisabled = (
  env: Readonly<Record<string, string | undefined>>,
): boolean => env.NO_COLOR !== undefined && env.NO_COLOR.length > 0;

const isDumbTerm = (
  env: Readonly<Record<string, string | undefined>>,
): boolean => env.TERM === DUMB_TERM;

const streamAllowsColor = (
  stream: OutputStream,
  env: Readonly<Record<string, string | undefined>>,
): boolean =>
  stream.isTTY === true && !noColorDisabled(env) && !isDumbTerm(env);

export const plainPainter: Painter = {
  paint: (text) => text,
};

function styleForStream(
  stream: OutputStream,
  styles: readonly TextStyle[],
  text: string,
): string {
  const format = [...styles];
  if (stream instanceof Writable) {
    return styleText(format, text, { stream: stream, validateStream: true });
  }
  return styleText(format, text, { validateStream: false });
}

export function painterFor(
  stream: OutputStream,
  env: Readonly<Record<string, string | undefined>>,
): Painter {
  if (!streamAllowsColor(stream, env)) return plainPainter;
  return {
    paint: (text, styles) => {
      if (styles.length === 0) return text;
      return styleForStream(stream, styles, text);
    },
  };
}

export function renderStyledLine(
  line: StyledLine,
  painter: Painter,
  fit?: { readonly width: number; readonly ellipsis: string },
): string {
  const ready =
    fit === undefined ? line : fitLine(line, fit.width, fit.ellipsis);
  return ready.map((part) => painter.paint(part.text, part.styles)).join('');
}

export const plainTextOf = (line: StyledLine): string =>
  line.map((part) => part.text).join('');
