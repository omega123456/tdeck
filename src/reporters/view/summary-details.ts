import path from 'node:path';
import { isMeasured, type CoverageMetric } from '../../model/coverage.ts';
import type { Failure } from '../../model/failure.ts';
import {
  ExecutionKind,
  scopeHidesSuites,
  type BailInfo,
  type RunEntry,
  type RunResult,
  type ScopeInfo,
  type SelectionFilters,
} from '../../model/run.ts';
import {
  SuiteState,
  suiteState,
  type FinishedSuiteState,
} from '../../model/suite-state.ts';
import {
  totalWarnings,
  warningsByLabel,
  type Warning,
  type WarningInFile,
  type WarningWithDetail,
} from '../../model/warning.ts';
import {
  charLength,
  glyphSegment,
  padEnd,
  segment,
  truncateEnd,
  truncateStart,
  type StyledLine,
} from './format.ts';
import type { GlyphSet } from './glyphs.ts';

const MAX_BELOW_GATE = 10;
const MAX_WARNING_LABELS = 5;
const MAX_WARNING_FILES = 3;
const MAX_FAILURES = 10;
const MAX_FAILURE_LINES = 3;
const SUITE_COLUMN_WIDTH = 10;
const FILE_COLUMN_WIDTH = 34;
const LABEL_COLUMN_WIDTH = 36;
const COUNT_COLUMN_WIDTH = 4;
const PERCENT_DECIMALS = 1;

const INDENT = '  ';
const SUB_INDENT = '      ';
const DEEP_INDENT = '        ';
const DOUBLE_SPACE = '  ';
const TRIPLE_SPACE = '   ';
const SINGLE_SPACE = ' ';

export const NO_COVERAGE_STATES: ReadonlySet<FinishedSuiteState> = new Set([
  SuiteState.cancelled,
  SuiteState.notRun,
  SuiteState.interrupted,
]);

export interface DetailRenderOptions {
  readonly glyphs: GlyphSet;
  readonly projectRoot: string;
  readonly logsDir: string;
  readonly truncate: boolean;
  readonly panelWidth: number | null;
}

export const metricText = (metric: CoverageMetric): string => {
  const formatted = metric.value.toFixed(PERCENT_DECIMALS);
  if (metric.gate === null) return `${metric.name} ${formatted}`;
  return `${metric.name} ${formatted}/${metric.gate}`;
};

function formatFilters(filters: SelectionFilters): string {
  return [
    ...filters.suites.map((suite) => `--suite ${suite}`),
    ...filters.tags.map((tag) => `--tag ${tag}`),
    ...filters.excludeTags.map((tag) => `--exclude-tag ${tag}`),
  ].join(SINGLE_SPACE);
}

function scopeLine(scope: ScopeInfo): StyledLine | null {
  if (!scopeHidesSuites(scope)) return null;
  const filterText = formatFilters(scope.filters);
  const suffix = filterText.length > 0 ? `${TRIPLE_SPACE}${filterText}` : '';
  return [
    segment(
      `${INDENT}Scope    ${scope.selected} of ${scope.total} suites${suffix}`,
    ),
  ];
}

function bailLine(bail: BailInfo | null): StyledLine | null {
  if (bail === null) return null;
  const stopped =
    bail.failureCount === 1
      ? `stopped after 1 failure in ${bail.triggerSuite}`
      : `stopped after ${bail.failureCount} failures`;
  const parts = [stopped];
  if (bail.cancelledCount > 0) parts.push(`${bail.cancelledCount} cancelled`);
  if (bail.notRunCount > 0) parts.push(`${bail.notRunCount} not run`);
  return [segment(`${INDENT}Bail     ${parts.join(TRIPLE_SPACE)}`)];
}

function scopeAndBailBlock(run: RunResult): StyledLine[] {
  const lines: StyledLine[] = [];
  const scope = scopeLine(run.scope);
  if (scope !== null) lines.push(scope);
  const bail = bailLine(run.bail);
  if (bail !== null) lines.push(bail);
  return lines;
}

interface SuiteFileBelowGate {
  readonly suite: string;
  readonly file: string;
  readonly metric: CoverageMetric;
}

function collectBelowGate(entries: readonly RunEntry[]): SuiteFileBelowGate[] {
  return entries.flatMap((entry) => {
    const state = suiteState(entry.result);
    if (NO_COVERAGE_STATES.has(state)) return [];
    if (!isMeasured(entry.result.coverage)) return [];
    return entry.result.coverage.filesBelowGate.map((item) => ({
      suite: entry.suite.name,
      file: item.file,
      metric: item.metric,
    }));
  });
}

function paddedSuiteName(name: string): string {
  if (charLength(name) >= SUITE_COLUMN_WIDTH) return `${name}${SINGLE_SPACE}`;
  return padEnd(name, SUITE_COLUMN_WIDTH);
}

function belowGateRow(
  item: SuiteFileBelowGate,
  options: DetailRenderOptions,
): StyledLine {
  const fileText = options.truncate
    ? truncateStart(item.file, FILE_COLUMN_WIDTH, options.glyphs.ellipsis)
    : item.file;
  return [
    segment(`${SUB_INDENT}${paddedSuiteName(item.suite)}`),
    segment(padEnd(fileText, FILE_COLUMN_WIDTH)),
    segment(`${DOUBLE_SPACE}${metricText(item.metric)}`, 'red'),
  ];
}

function coverageBelowGateBlock(
  entries: readonly RunEntry[],
  options: DetailRenderOptions,
): StyledLine[] {
  const items = collectBelowGate(entries);
  if (items.length === 0) return [];
  const shown = options.truncate ? items.slice(0, MAX_BELOW_GATE) : items;
  const lines: StyledLine[] = [
    [segment(`${INDENT}Coverage below gate`, 'bold')],
    ...shown.map((item) => belowGateRow(item, options)),
  ];
  const hidden = items.length - shown.length;
  if (hidden > 0) {
    const word = hidden === 1 ? 'file' : 'files';
    lines.push([
      segment(`${SUB_INDENT}+${hidden} more ${word} in ${options.logsDir}`),
    ]);
  }
  return lines;
}

const isFileWarning = (warning: Warning): warning is WarningInFile =>
  warning.file !== null;

const isDetailWarning = (warning: Warning): warning is WarningWithDetail =>
  warning.file === null;

function warningLabelLines(
  label: string,
  warnings: readonly Warning[],
  options: DetailRenderOptions,
): StyledLine[] {
  const count = totalWarnings(warnings);
  const suites = [...new Set(warnings.map((warning) => warning.suite))].join(
    ', ',
  );
  const displayLabel = options.truncate
    ? truncateEnd(label, LABEL_COLUMN_WIDTH - 1, options.glyphs.ellipsis)
    : label;
  const heading: StyledLine = [
    segment(`${SUB_INDENT}${padEnd(displayLabel, LABEL_COLUMN_WIDTH)}`),
    segment(padEnd(String(count), COUNT_COLUMN_WIDTH), 'yellow'),
    segment(suites),
  ];
  const fileWarnings = warnings.filter(isFileWarning);
  const detailWarnings = warnings.filter(isDetailWarning);
  const shownFiles = options.truncate
    ? fileWarnings.slice(0, MAX_WARNING_FILES)
    : fileWarnings;
  const fileLines: StyledLine[] = shownFiles.map((warning) => [
    segment(
      `${DEEP_INDENT}${padEnd(warning.file, FILE_COLUMN_WIDTH)}${warning.count}`,
    ),
  ]);
  const firstFile = fileWarnings.at(0);
  if (firstFile !== undefined) {
    fileLines.push([segment(`${DEEP_INDENT}first: ${firstFile.firstMessage}`)]);
  }
  const detailLines: StyledLine[] = detailWarnings.map((warning) => [
    segment(`${DEEP_INDENT}${warning.detail}`),
  ]);
  return [heading, ...fileLines, ...detailLines];
}

function warningsBlock(
  entries: readonly RunEntry[],
  options: DetailRenderOptions,
): StyledLine[] {
  const all = entries.flatMap((entry) => entry.result.warnings);
  if (all.length === 0) return [];
  const grouped = [...warningsByLabel(all)];
  const totalCount = totalWarnings(all);
  const labelWord = grouped.length === 1 ? 'label' : 'labels';
  const heading: StyledLine = [
    segment(INDENT),
    segment(`${options.glyphs.warned} Warnings`, 'bold', 'yellow'),
    segment(`${DOUBLE_SPACE}${totalCount} in ${grouped.length} ${labelWord}`),
  ];
  const shown = options.truncate
    ? grouped.slice(0, MAX_WARNING_LABELS)
    : grouped;
  const lines: StyledLine[] = [
    heading,
    ...shown.flatMap(([label, items]) =>
      warningLabelLines(label, items, options),
    ),
  ];
  const hidden = grouped.length - shown.length;
  if (hidden > 0) {
    const word = hidden === 1 ? 'label' : 'labels';
    lines.push([
      segment(`${SUB_INDENT}+${hidden} more ${word} in ${options.logsDir}`),
    ]);
  }
  return lines;
}

interface FailureWithLog {
  readonly failure: Failure;
  readonly logPath: string;
}

const failurePriority = (entry: FailureWithLog): number =>
  entry.failure.location === null ? 1 : 0;

function collectFailures(
  entries: readonly RunEntry[],
  projectRoot: string,
): FailureWithLog[] {
  return entries
    .flatMap((entry) => {
      const execution = entry.result.execution;
      const logPath =
        execution.kind === ExecutionKind.ran
          ? path.relative(projectRoot, execution.logPath)
          : '';
      return entry.result.failures.map((failure) => ({
        failure: failure,
        logPath: logPath,
      }));
    })
    .toSorted((left, right) => failurePriority(left) - failurePriority(right));
}

function wrapText(text: string, maxWidth: number): string[] {
  if (charLength(text) <= maxWidth) return [text];
  const words = text.split(SINGLE_SPACE);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current.length === 0 ? word : `${current} ${word}`;
    if (charLength(candidate) <= maxWidth || current.length === 0) {
      current = candidate;
      continue;
    }
    lines.push(current);
    current = word;
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

function failureHeaderLine(failure: Failure, glyphs: GlyphSet): StyledLine {
  if (failure.location === null) {
    return [
      segment(INDENT),
      glyphSegment(glyphs, SuiteState.failed),
      segment(`${SINGLE_SPACE}${failure.suite}`),
    ];
  }
  const location = `${failure.location.file}:${failure.location.line}`;
  return [
    segment(INDENT),
    glyphSegment(glyphs, SuiteState.failed),
    segment(`${SINGLE_SPACE}${paddedSuiteName(failure.suite)}${location}`),
  ];
}

function failureTestLines(
  testName: string,
  options: DetailRenderOptions,
): StyledLine[] {
  if (!options.truncate || options.panelWidth === null) {
    return [[segment(`${SUB_INDENT}${testName}`)]];
  }
  const available = Math.max(1, options.panelWidth - charLength(SUB_INDENT));
  return wrapText(testName, available).map((line) => [
    segment(`${SUB_INDENT}${line}`),
  ]);
}

function failureBlock(
  entry: FailureWithLog,
  options: DetailRenderOptions,
): StyledLine[] {
  const failure = entry.failure;
  const shownMessages = options.truncate
    ? failure.message.slice(0, MAX_FAILURE_LINES)
    : failure.message;
  const styledRed = failure.location !== null;
  const messageLines: StyledLine[] = shownMessages.map((line) => [
    styledRed
      ? segment(`${SUB_INDENT}${line}`, 'red')
      : segment(`${SUB_INDENT}${line}`),
  ]);
  const hiddenLines = failure.message.length - shownMessages.length;
  if (hiddenLines > 0) {
    const word = hiddenLines === 1 ? 'line' : 'lines';
    messageLines.push([
      segment(`${SUB_INDENT}+${hiddenLines} more ${word} in ${entry.logPath}`),
    ]);
  }
  return [
    failureHeaderLine(failure, options.glyphs),
    ...failureTestLines(failure.test, options),
    ...messageLines,
  ];
}

function failuresBlock(
  entries: readonly RunEntry[],
  options: DetailRenderOptions,
): StyledLine[] {
  const all = collectFailures(entries, options.projectRoot);
  if (all.length === 0) return [];
  const shown = options.truncate ? all.slice(0, MAX_FAILURES) : all;
  const heading: StyledLine = [
    segment(`${INDENT}Failures`, 'bold'),
    segment(`${DOUBLE_SPACE}${all.length}, showing ${shown.length}`, 'dim'),
  ];
  const lines: StyledLine[] = [
    heading,
    ...shown.flatMap((entry) => failureBlock(entry, options)),
  ];
  const hidden = all.length - shown.length;
  if (hidden > 0) {
    const word = hidden === 1 ? 'failure' : 'failures';
    lines.push([
      segment(`${INDENT}+${hidden} more ${word} in ${options.logsDir}`),
    ]);
  }
  return lines;
}

export function renderDetailBlocks(
  run: RunResult,
  options: DetailRenderOptions,
): StyledLine[][] {
  return [
    scopeAndBailBlock(run),
    coverageBelowGateBlock(run.entries, options),
    warningsBlock(run.entries, options),
    failuresBlock(run.entries, options),
  ].filter((block) => block.length > 0);
}
