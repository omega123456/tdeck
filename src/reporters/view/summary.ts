import path from 'node:path';
import {
  CoverageStatus,
  isMeasured,
  type CoverageEvaluation,
} from '../../model/coverage.ts';
import type { RunEntry, RunResult } from '../../model/run.ts';
import {
  suiteState,
  type FinishedSuiteState,
} from '../../model/suite-state.ts';
import { verdictOf } from '../../model/verdict.ts';
import {
  columnWidthsFor,
  finishedSuiteDetail,
  finishedSuiteTime,
  formatTableRow,
  headerLine,
  panelWidthFor,
  type RowLayout,
} from './columns.ts';
import {
  formatDuration,
  ruleLine,
  segment,
  type Segment,
  type StyledLine,
} from './format.ts';
import type { GlyphSet } from './glyphs.ts';
import {
  metricText,
  NO_COVERAGE_STATES,
  renderDetailBlocks,
} from './summary-details.ts';

export {
  metricText,
  renderDetailBlocks,
  type DetailRenderOptions,
} from './summary-details.ts';

const INDENT = '  ';
const SUB_INDENT = '      ';
const DOUBLE_SPACE = '  ';
const TRIPLE_SPACE = '   ';

export interface SummaryPaths {
  readonly projectRoot: string;
  readonly outputDir: string;
}

export const relativeLogsDir = ({
  projectRoot,
  outputDir,
}: SummaryPaths): string => {
  const relative = path.relative(projectRoot, path.join(outputDir, 'logs'));
  return `${relative}/`;
};

export const relativeReportPath = ({
  projectRoot,
  outputDir,
}: SummaryPaths): string =>
  path.relative(projectRoot, path.join(outputDir, 'tdeck-report.json'));

export interface SummaryRenderOptions extends SummaryPaths {
  readonly title: string;
  readonly failOnWarnings: boolean;
  readonly glyphs: GlyphSet;
  readonly columns: number;
}

function coverageLine(
  coverage: CoverageEvaluation,
  state: FinishedSuiteState,
): StyledLine | null {
  if (NO_COVERAGE_STATES.has(state)) return null;
  if (coverage.status === CoverageStatus.notConfigured) return null;
  const prefix = segment(`${SUB_INDENT}coverage`, 'dim');
  if (coverage.status === CoverageStatus.skipped) {
    return [prefix, segment(`${DOUBLE_SPACE}skipped (--no-coverage)`)];
  }
  if (coverage.status === CoverageStatus.noReport) {
    return [prefix, segment(`${DOUBLE_SPACE}no report`, 'yellow')];
  }
  if (!isMeasured(coverage)) return null;
  const metrics = coverage.metrics.flatMap((metric): Segment[] => [
    segment(DOUBLE_SPACE),
    metric.met
      ? segment(metricText(metric))
      : segment(metricText(metric), 'red'),
  ]);
  return [prefix, ...metrics];
}

function summaryTableLines(
  entries: readonly RunEntry[],
  layout: RowLayout,
): StyledLine[] {
  return entries.flatMap((entry) => {
    const state = suiteState(entry.result);
    const row = formatTableRow(
      {
        state: state,
        name: entry.suite.name,
        runner: entry.suite.runner,
        detail: finishedSuiteDetail(entry.result, state),
        time: finishedSuiteTime(entry.result),
      },
      layout,
    );
    const coverage = coverageLine(entry.result.coverage, state);
    return coverage === null ? [row] : [row, coverage];
  });
}

export function renderSummary(
  run: RunResult,
  options: SummaryRenderOptions,
): StyledLine[] {
  const width = panelWidthFor(options.columns);
  const verdict = verdictOf(run, options.failOnWarnings);
  const logsDir = relativeLogsDir(options);
  const reportPath = relativeReportPath(options);
  const header = headerLine(
    options.title,
    [
      segment(verdict.label, 'bold', verdict.style),
      segment(`${DOUBLE_SPACE}${formatDuration(run.interval)}`, 'dim'),
    ],
    { panelWidth: width, ellipsis: options.glyphs.ellipsis },
  );
  const rule = ruleLine(options.glyphs, width);
  const layout: RowLayout = {
    widths: columnWidthsFor(
      run.entries.map((entry) => entry.suite),
      width,
    ),
    panelWidth: width,
    glyphs: options.glyphs,
    frame: 0,
  };
  const table = summaryTableLines(run.entries, layout);
  const blocks = renderDetailBlocks(run, {
    glyphs: options.glyphs,
    projectRoot: options.projectRoot,
    logsDir: logsDir,
    truncate: true,
    panelWidth: width,
  });
  const detailLines = blocks.flatMap((block) => [[], ...block]);
  const footer: StyledLine[] = [
    [
      segment(INDENT),
      segment(verdict.label, 'bold', verdict.style),
      segment(`${TRIPLE_SPACE}exit ${verdict.exitCode}`),
    ],
    [segment(`${INDENT}logs     ${logsDir}`)],
    [segment(`${INDENT}report   ${reportPath}`)],
  ];
  return [header, rule, ...table, ...detailLines, rule, ...footer];
}
