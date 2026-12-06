import { NotRunReason } from '../../model/run.ts';
import { SuiteState, suiteState } from '../../model/suite-state.ts';
import { StopReason, type TerminalSize } from '../../plugins/contracts.ts';
import {
  columnWidthsFor,
  finishedSuiteDetail,
  finishedSuiteTime,
  formatTableRow,
  headerLine,
  panelWidthFor,
  progressDetail,
  type RowLayout,
  type TableRowInput,
} from './columns.ts';
import {
  charLength,
  formatDuration,
  glyphSegment,
  lineLength,
  ruleLine,
  segment,
  type Segment,
  type StyledLine,
} from './format.ts';
import type { GlyphSet } from './glyphs.ts';
import { PanelState, type PanelRow } from './panel-state.ts';

export { PanelState, type PanelRow } from './panel-state.ts';

export const MIN_LIVE_ROWS = 8;
export const SPINNER_INTERVAL_MS = 80;

const CHROME_ROWS = 5;
const MAX_RUNNING_ROWS = 8;
const TALLY_GAP = '   ';
const INDENT = '  ';
const SINGLE_SPACE = ' ';

const PROBLEM_STATES: ReadonlySet<SuiteState> = new Set([
  SuiteState.failed,
  SuiteState.warned,
  SuiteState.cancelled,
  SuiteState.interrupted,
]);

export interface RenderPanelOptions {
  readonly title: string;
  readonly logsDir: string;
  readonly size: TerminalSize;
  readonly glyphs: GlyphSet;
  readonly now: Date;
}

function forceQuitHint(reason: StopReason | null): StyledLine | null {
  if (reason === null) return null;
  const text =
    reason === StopReason.interrupt
      ? 'Press Ctrl-C again to force quit'
      : 'Press Ctrl-C to force quit';
  return [segment(`${INDENT}${text}`)];
}

function runningDetail(
  row: PanelRow,
  state: PanelState,
  options: RenderPanelOptions,
): StyledLine {
  if (state.cancelsRunning) return [segment('stopping', 'cyan')];
  const width = panelWidthFor(options.size.columns);
  return progressDetail(row.reading, options.glyphs, width);
}

function rowDetail(
  row: PanelRow,
  state: PanelState,
  options: RenderPanelOptions,
): StyledLine {
  if (row.state === SuiteState.queued) return [segment('queued', 'dim')];
  if (row.state === SuiteState.running) {
    return runningDetail(row, state, options);
  }
  if (row.result !== null) {
    return finishedSuiteDetail(row.result, suiteState(row.result));
  }
  const reason = row.notRunReason ?? NotRunReason.bail;
  return [segment(`not run  ${reason}`)];
}

function rowTime(row: PanelRow, now: Date): string | null {
  if (row.state === SuiteState.running && row.startedAt !== null) {
    return formatDuration({ start: row.startedAt, end: now });
  }
  if (row.result !== null) return finishedSuiteTime(row.result);
  return null;
}

function toTableRow(
  row: PanelRow,
  state: PanelState,
  options: RenderPanelOptions,
): TableRowInput {
  return {
    state: row.state,
    name: row.suite.name,
    runner: row.suite.runner,
    detail: rowDetail(row, state, options),
    time: rowTime(row, options.now),
  };
}

interface SlicedRows<TItem> {
  readonly shown: readonly TItem[];
  readonly hidden: number;
}

function sliceRunning(
  rows: readonly PanelRow[],
  space: number,
): SlicedRows<PanelRow> {
  const limit = Math.min(MAX_RUNNING_ROWS, space);
  if (rows.length <= limit) return { shown: rows, hidden: 0 };
  if (space <= 0) return { shown: [], hidden: 0 };
  const shownCount = Math.min(MAX_RUNNING_ROWS, space - 1);
  return {
    shown: rows.slice(0, shownCount),
    hidden: rows.length - shownCount,
  };
}

const byLatestFinished = (left: PanelRow, right: PanelRow): number =>
  (right.finishedOrder ?? 0) - (left.finishedOrder ?? 0);

function sliceProblems(
  rows: readonly PanelRow[],
  space: number,
): SlicedRows<PanelRow> {
  if (rows.length <= space) return { shown: rows, hidden: 0 };
  if (space <= 0) return { shown: [], hidden: 0 };
  const shownCount = space - 1;
  const latestKeys = new Set(
    rows
      .toSorted(byLatestFinished)
      .slice(0, shownCount)
      .map((row) => row.suite.key),
  );
  return {
    shown: rows.filter((row) => latestKeys.has(row.suite.key)),
    hidden: rows.length - shownCount,
  };
}

function collapseLine(
  glyphs: GlyphSet,
  state: SuiteState,
  label: string,
): StyledLine {
  return [
    segment(INDENT),
    glyphSegment(glyphs, state),
    segment(`${SINGLE_SPACE}${label}`),
  ];
}

function collapseLinesFor(
  rows: readonly PanelRow[],
  glyphs: GlyphSet,
): StyledLine[] {
  const passedCount = rows.filter(
    (row) => row.state === SuiteState.passed,
  ).length;
  const queuedCount = rows.filter(
    (row) => row.state === SuiteState.queued,
  ).length;
  const notRunCount = rows.filter(
    (row) => row.state === SuiteState.notRun,
  ).length;
  const lines: StyledLine[] = [];
  if (passedCount > 0) {
    lines.push(
      collapseLine(glyphs, SuiteState.passed, `${passedCount} passed`),
    );
  }
  if (queuedCount > 0) {
    lines.push(
      collapseLine(glyphs, SuiteState.queued, `${queuedCount} queued`),
    );
  }
  if (notRunCount > 0) {
    lines.push(
      collapseLine(glyphs, SuiteState.notRun, `${notRunCount} not run`),
    );
  }
  return lines;
}

function moreProblemsLine(hidden: number): StyledLine {
  const word = hidden === 1 ? 'problem' : 'problems';
  return [segment(`${INDENT}+${hidden} more ${word}`)];
}

function collapsedBody(
  state: PanelState,
  budget: number,
  options: RenderPanelOptions,
): StyledLine[] {
  const collapsed = collapseLinesFor(state.rows, options.glyphs).slice(
    0,
    Math.max(0, budget),
  );
  const afterCollapse = Math.max(0, budget - collapsed.length);
  const running = sliceRunning(
    state.rows.filter((row) => row.state === SuiteState.running),
    afterCollapse,
  );
  const usedByRunning = running.shown.length + (running.hidden > 0 ? 1 : 0);
  const problems = sliceProblems(
    state.rows.filter((row) => PROBLEM_STATES.has(row.state)),
    Math.max(0, afterCollapse - usedByRunning),
  );
  const visible = [...running.shown, ...problems.shown];
  const width = panelWidthFor(options.size.columns);
  const layout: RowLayout = {
    widths: columnWidthsFor(
      visible.map((row) => row.suite),
      width,
    ),
    panelWidth: width,
    glyphs: options.glyphs,
    frame: state.frame,
  };
  const lines: StyledLine[] = running.shown.map((row) =>
    formatTableRow(toTableRow(row, state, options), layout),
  );
  if (running.hidden > 0) {
    lines.push([
      segment(
        `${INDENT}${options.glyphs.ellipsis} and ${running.hidden} more running`,
      ),
    ]);
  }
  lines.push(
    ...problems.shown.map((row) =>
      formatTableRow(toTableRow(row, state, options), layout),
    ),
  );
  if (problems.hidden > 0) lines.push(moreProblemsLine(problems.hidden));
  return [...lines, ...collapsed];
}

function fullBody(
  state: PanelState,
  options: RenderPanelOptions,
): StyledLine[] {
  const width = panelWidthFor(options.size.columns);
  const layout: RowLayout = {
    widths: columnWidthsFor(
      state.rows.map((row) => row.suite),
      width,
    ),
    panelWidth: width,
    glyphs: options.glyphs,
    frame: state.frame,
  };
  return state.rows.map((row) =>
    formatTableRow(toTableRow(row, state, options), layout),
  );
}

function footerTallies(rows: readonly PanelRow[]): Segment[] {
  const failed = rows.filter((row) => row.state === SuiteState.failed).length;
  const warned = rows.filter((row) => row.state === SuiteState.warned).length;
  const running = rows.filter((row) => row.state === SuiteState.running).length;
  const tallies: Segment[] = [];
  if (failed > 0) tallies.push(segment(`failed ${failed}`, 'red'));
  if (warned > 0) tallies.push(segment(`warnings ${warned}`, 'yellow'));
  if (running > 0) tallies.push(segment(`running ${running}`));
  return tallies;
}

function joinWithGap(parts: readonly Segment[]): Segment[] {
  return parts.flatMap((part, index) =>
    index === 0 ? [part] : [segment(TALLY_GAP), part],
  );
}

function footerLine(
  state: PanelState,
  logsDir: string,
  panelWidth: number,
): StyledLine {
  const tallies = footerTallies(state.rows);
  const base: Segment[] = [segment(INDENT), ...joinWithGap(tallies)];
  const logsText = `logs ${logsDir}`;
  const prefix = tallies.length > 0 ? TALLY_GAP : '';
  const fitsLogs =
    lineLength(base) + charLength(prefix) + charLength(logsText) <= panelWidth;
  if (!fitsLogs) return base;
  return [...base, segment(`${prefix}${logsText}`)];
}

export function renderPanel(
  state: PanelState,
  options: RenderPanelOptions,
): StyledLine[] {
  const width = panelWidthFor(options.size.columns);
  const hint = forceQuitHint(state.stopReason);
  const budget = Math.max(
    0,
    options.size.rows - CHROME_ROWS - (hint === null ? 0 : 1),
  );
  const headerWord = state.stopReason === null ? 'running' : 'stopping';
  const elapsed = formatDuration({ start: state.startedAt, end: options.now });
  const header = headerLine(
    options.title,
    [segment(headerWord, 'bold', 'cyan'), segment(`  ${elapsed}`, 'dim')],
    { panelWidth: width, ellipsis: options.glyphs.ellipsis },
  );
  const body =
    state.rows.length <= budget
      ? fullBody(state, options)
      : collapsedBody(state, budget, options);
  const rule = ruleLine(options.glyphs, width);
  const lines: StyledLine[] = [
    header,
    rule,
    ...body,
    rule,
    footerLine(state, options.logsDir, width),
  ];
  if (hint !== null) lines.push(hint);
  return lines;
}
