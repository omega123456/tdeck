import { ranNoTests } from '../../model/counts.ts';
import { ProgressKind, type ProgressReading } from '../../model/progress.ts';
import {
  ExecutionKind,
  type SuiteIdentity,
  type SuiteResult,
} from '../../model/run.ts';
import {
  SuiteState,
  type FinishedSuiteState,
} from '../../model/suite-state.ts';
import {
  charLength,
  countsSegments,
  fitLine,
  formatDuration,
  glyphSegment,
  lineLength,
  padEnd,
  segment,
  spread,
  truncateEnd,
  type StyledLine,
} from './format.ts';
import type { GlyphSet } from './glyphs.ts';

export const MAX_PANEL_WIDTH = 72;
export const MAX_TITLE_WIDTH = 32;
export const MAX_NAME_WIDTH = 14;
export const MAX_RUNNER_WIDTH = 12;
export const DROP_RUNNER_BELOW = 60;
export const PERCENT_ONLY_BELOW = 44;
export const WIDE_BAR_CELLS = 16;
export const NARROW_BAR_CELLS = 8;

const FULL_PERCENT = 100;
const MAX_RUNNING_PERCENT = 99;
const MIN_NAME_WIDTH = 6;
const INDENT = '  ';
const COLUMN_GAP = '  ';
const SINGLE_SPACE = ' ';

export const panelWidthFor = (columns: number): number =>
  Math.min(MAX_PANEL_WIDTH, Math.max(1, columns - 1));

export const showsRunner = (panelWidth: number): boolean =>
  panelWidth >= DROP_RUNNER_BELOW;

export const showsBar = (panelWidth: number): boolean =>
  panelWidth >= PERCENT_ONLY_BELOW;

export const barCellsFor = (panelWidth: number): number =>
  panelWidth >= DROP_RUNNER_BELOW ? WIDE_BAR_CELLS : NARROW_BAR_CELLS;

export interface ColumnWidths {
  readonly name: number;
  readonly runner: number;
}

const longestLength = (values: readonly string[]): number =>
  values.reduce((longest, value) => Math.max(longest, charLength(value)), 0);

export function columnWidthsFor(
  suites: readonly SuiteIdentity[],
  panelWidth: number,
): ColumnWidths {
  const name = Math.min(
    MAX_NAME_WIDTH,
    longestLength(suites.map((suite) => suite.name)),
  );
  if (!showsRunner(panelWidth)) return { name: name, runner: 0 };
  const runner = Math.min(
    MAX_RUNNER_WIDTH,
    longestLength(suites.map((suite) => suite.runner)),
  );
  return { name: name, runner: runner };
}

export const runningPercent = (done: number, total: number): number =>
  Math.min(
    MAX_RUNNING_PERCENT,
    Math.max(0, Math.floor((done / total) * FULL_PERCENT)),
  );

export const clampedPercent = (percent: number): number =>
  Math.min(MAX_RUNNING_PERCENT, Math.max(0, Math.floor(percent)));

export function progressBar(
  percent: number,
  glyphs: GlyphSet,
  cells: number,
): StyledLine {
  const filled = Math.floor((percent / FULL_PERCENT) * cells);
  return [
    segment(glyphs.barFilled.repeat(filled), 'cyan'),
    segment(glyphs.barEmpty.repeat(cells - filled), 'dim'),
    segment(`${COLUMN_GAP}${percent}%`),
  ];
}

export function progressDetail(
  reading: ProgressReading | null,
  glyphs: GlyphSet,
  panelWidth: number,
): StyledLine {
  if (reading === null) return [segment('running', 'cyan')];
  if (reading.kind === ProgressKind.phase) {
    return [segment(reading.phase, 'cyan')];
  }
  if (reading.kind === ProgressKind.percent) {
    const percent = clampedPercent(reading.percent);
    if (!showsBar(panelWidth)) return [segment(`${percent}%`)];
    return progressBar(percent, glyphs, barCellsFor(panelWidth));
  }
  if (reading.total === null || reading.total <= 0) {
    return [segment(`${reading.done} done`)];
  }
  const percent = runningPercent(reading.done, reading.total);
  if (!showsBar(panelWidth)) return [segment(`${percent}%`)];
  return [
    ...progressBar(percent, glyphs, barCellsFor(panelWidth)),
    segment(`${COLUMN_GAP}${reading.done}/${reading.total}`, 'dim'),
  ];
}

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

function rowLeft(
  row: TableRowInput,
  nameWidth: number,
  layout: RowLayout,
): StyledLine {
  const name = padEnd(
    truncateEnd(row.name, nameWidth, layout.glyphs.ellipsis),
    nameWidth,
  );
  const runner =
    layout.widths.runner > 0
      ? `${padEnd(
          truncateEnd(row.runner, layout.widths.runner, layout.glyphs.ellipsis),
          layout.widths.runner,
        )}${COLUMN_GAP}`
      : '';
  return [
    segment(INDENT),
    glyphSegment(layout.glyphs, row.state, layout.frame),
    segment(`${SINGLE_SPACE}${name}${COLUMN_GAP}${runner}`),
    ...row.detail,
  ];
}

function shrunkNameWidth(
  leftLength: number,
  maxLeft: number,
  nameWidth: number,
): number {
  const overflow = leftLength - maxLeft;
  return Math.max(MIN_NAME_WIDTH, nameWidth - overflow);
}

export function formatTableRow(
  row: TableRowInput,
  layout: RowLayout,
): StyledLine {
  const left = rowLeft(row, layout.widths.name, layout);
  if (row.time === null) return left;
  const timePart = [segment(row.time, 'dim')];
  const maxLeft = layout.panelWidth - charLength(row.time) - 1;
  if (lineLength(left) <= maxLeft) {
    return spread(left, timePart, layout.panelWidth);
  }
  const narrowed = shrunkNameWidth(
    lineLength(left),
    maxLeft,
    layout.widths.name,
  );
  const narrowedLeft = rowLeft(row, narrowed, layout);
  const fitted = fitLine(narrowedLeft, maxLeft, layout.glyphs.ellipsis);
  return spread(fitted, timePart, layout.panelWidth);
}

export function headerLine(
  title: string,
  right: StyledLine,
  layout: { readonly panelWidth: number; readonly ellipsis: string },
): StyledLine {
  const trimmed = truncateEnd(title, MAX_TITLE_WIDTH, layout.ellipsis);
  return spread([segment(trimmed, 'bold')], right, layout.panelWidth);
}

function terminatedDetail(
  label: string,
  result: SuiteResult,
  style: 'yellow' | null,
): StyledLine {
  const styled = (text: string) =>
    style === null ? segment(text) : segment(text, style);
  if (ranNoTests(result.counts)) return [styled(label)];
  return [styled(`${label}${COLUMN_GAP}`), ...countsSegments(result.counts)];
}

export function finishedSuiteDetail(
  result: SuiteResult,
  state: FinishedSuiteState,
): StyledLine {
  if (result.execution.kind === ExecutionKind.notRun) {
    return [segment(`not run${COLUMN_GAP}${result.execution.reason}`)];
  }
  if (state === SuiteState.cancelled) {
    return terminatedDetail('cancelled', result, null);
  }
  if (state === SuiteState.interrupted) {
    return terminatedDetail('interrupted', result, 'yellow');
  }
  if (ranNoTests(result.counts)) {
    return state === SuiteState.warned
      ? [segment('no tests run', 'yellow')]
      : [segment('no tests run')];
  }
  return countsSegments(result.counts);
}

export function finishedSuiteTime(result: SuiteResult): string | null {
  if (result.execution.kind === ExecutionKind.notRun) return null;
  return formatDuration(result.execution.interval);
}
