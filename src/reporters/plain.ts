import { ranNoTests } from '../model/counts.ts';
import {
  CoverageStatus,
  isMeasured,
  type CoverageEvaluation,
} from '../model/coverage.ts';
import {
  ExecutionKind,
  type RunResult,
  type SuiteIdentity,
  type SuiteResult,
} from '../model/run.ts';
import {
  SuiteState,
  suiteState,
  type FinishedSuiteState,
} from '../model/suite-state.ts';
import { verdictOf } from '../model/verdict.ts';
import {
  Charset,
  type Reporter,
  type ReporterContext,
  type ReporterDefinition,
  type SuiteProgressEvent,
} from '../plugins/contracts.ts';
import {
  countsPlainText,
  formatDuration,
  plainPainter,
  renderStyledLine,
} from './view/format.ts';
import { glyphsFor } from './view/glyphs.ts';
import {
  PLAIN_PART_SEPARATOR,
  plainProgressLine,
  plainSuiteLine,
  ProgressLineDeduper,
} from './view/plain-progress.ts';
import {
  metricText,
  NO_COVERAGE_STATES,
  renderDetailBlocks,
} from './view/summary-details.ts';
import { relativeLogsDir, relativeReportPath } from './view/summary.ts';

export const PLAIN_REPORTER = 'plain';

const METRIC_SEPARATOR = ' ';
const FOOTER_GAP = '   ';

function plainStateWord(
  result: SuiteResult,
  state: FinishedSuiteState,
): string {
  if (state === SuiteState.warned) {
    const noTestsOnly =
      ranNoTests(result.counts) && result.warnings.length === 0;
    return noTestsOnly ? 'no tests run' : 'warnings';
  }
  return state;
}

function plainCoverage(
  coverage: CoverageEvaluation,
  state: FinishedSuiteState,
): string | null {
  if (NO_COVERAGE_STATES.has(state)) return null;
  if (coverage.status === CoverageStatus.notConfigured) return null;
  if (coverage.status === CoverageStatus.skipped) {
    return 'coverage skipped (--no-coverage)';
  }
  if (coverage.status === CoverageStatus.noReport) return 'coverage no report';
  if (!isMeasured(coverage)) return null;
  return coverage.metrics.map(metricText).join(METRIC_SEPARATOR);
}

export const plainSuiteStartLine = (suite: SuiteIdentity): string =>
  plainSuiteLine(suite, 'start');

export function plainSuiteFinishLine(
  suite: SuiteIdentity,
  result: SuiteResult,
): string {
  const state = suiteState(result);
  const parts: string[] = [plainStateWord(result, state)];
  if (result.execution.kind === ExecutionKind.notRun) {
    parts.push(result.execution.reason);
    return plainSuiteLine(suite, parts.join(PLAIN_PART_SEPARATOR));
  }
  if (!ranNoTests(result.counts)) parts.push(countsPlainText(result.counts));
  parts.push(formatDuration(result.execution.interval));
  const coverage = plainCoverage(result.coverage, state);
  if (coverage !== null) parts.push(coverage);
  return plainSuiteLine(suite, parts.join(PLAIN_PART_SEPARATOR));
}

export function plainDetailLines(
  run: RunResult,
  context: ReporterContext,
): string[] {
  const logsDir = relativeLogsDir(context);
  const blocks = renderDetailBlocks(run, {
    glyphs: glyphsFor(Charset.ascii),
    projectRoot: context.projectRoot,
    logsDir: logsDir,
    truncate: false,
    panelWidth: null,
  });
  return blocks.flat().map((line) => renderStyledLine(line, plainPainter));
}

export function plainFooterLine(
  run: RunResult,
  context: ReporterContext,
): string {
  const verdict = verdictOf(run, context.failOnWarnings);
  const logsDir = relativeLogsDir(context);
  const reportPath = relativeReportPath(context);
  return [
    `tdeck: ${verdict.label}`,
    `exit ${verdict.exitCode}`,
    `logs ${logsDir}`,
    `report ${reportPath}`,
  ].join(FOOTER_GAP);
}

export function createPlainReporter(context: ReporterContext): Reporter {
  const writeLine = (line: string): void => {
    context.stdout.write(`${line}\n`);
  };
  const progressLines = new ProgressLineDeduper();
  const writeProgress = (event: SuiteProgressEvent): void => {
    const line = plainProgressLine(event.suite, event.reading);
    if (!progressLines.shouldWrite(event.suite.key, line)) return;
    writeLine(line);
  };
  return {
    runStarted: () => writeLine('tdeck: start'),
    suiteStarted: (event) => writeLine(plainSuiteStartLine(event.suite)),
    suiteProgress: (event) => writeProgress(event),
    suiteFinished: (event) =>
      writeLine(plainSuiteFinishLine(event.suite, event.result)),
    runStopping: () => undefined,
    runFinished: (event) => {
      plainDetailLines(event.run, context).forEach(writeLine);
      writeLine(plainFooterLine(event.run, context));
    },
    runAborted: () => undefined,
  };
}

export const plainReporter: ReporterDefinition = {
  name: PLAIN_REPORTER,
  create: createPlainReporter,
};
