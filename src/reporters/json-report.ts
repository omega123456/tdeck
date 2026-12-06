import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { differenceInMilliseconds, formatISO } from 'date-fns';
import { isMeasured, type CoverageEvaluation } from '../model/coverage.ts';
import { ExecutionKind, type RunEntry, type RunResult } from '../model/run.ts';
import { suiteState } from '../model/suite-state.ts';
import { verdictOf } from '../model/verdict.ts';
import type { Warning } from '../model/warning.ts';
import type {
  Reporter,
  ReporterContext,
  ReporterDefinition,
} from '../plugins/contracts.ts';
import {
  REPORT_SCHEMA_VERSION,
  type JsonReport,
  type JsonReportSuite,
  type JsonReportWarning,
} from './report-schema.ts';

export const JSON_REPORT_REPORTER = 'json-report';
export const REPORT_FILE_NAME = 'tdeck-report.json';

const TOOL_NAME = 'tdeck';
const JSON_INDENT = 2;

const durationMs = (start: Date, end: Date): number =>
  Math.max(0, differenceInMilliseconds(end, start));

function toReportWarning(warning: Warning): JsonReportWarning {
  if (warning.file === null) {
    return {
      label: warning.label,
      file: null,
      count: warning.count,
      detail: warning.detail,
    };
  }
  return {
    label: warning.label,
    file: warning.file,
    count: warning.count,
    firstMessage: warning.firstMessage,
  };
}

function toReportCoverage(coverage: CoverageEvaluation) {
  if (!isMeasured(coverage)) {
    return { status: coverage.status, metrics: [], filesBelowGate: [] };
  }
  return {
    status: coverage.status,
    metrics: coverage.metrics.map((metric) => ({
      name: metric.name,
      value: metric.value,
      gate: metric.gate,
      met: metric.met,
    })),
    filesBelowGate: coverage.filesBelowGate.map((item) => ({
      file: item.file,
      metric: {
        name: item.metric.name,
        value: item.metric.value,
        gate: item.metric.gate,
        met: item.metric.met,
      },
    })),
  };
}

function toReportSuite(entry: RunEntry, projectRoot: string): JsonReportSuite {
  const result = entry.result;
  const execution = result.execution;
  const base = {
    key: entry.suite.key,
    name: entry.suite.name,
    runner: entry.suite.runner,
    state: suiteState(result),
    counts: { ...result.counts },
    failures: result.failures.map((failure) => ({
      location: failure.location === null ? null : { ...failure.location },
      test: failure.test,
      message: [...failure.message],
    })),
    warnings: result.warnings.map(toReportWarning),
    coverage: toReportCoverage(result.coverage),
  };
  if (execution.kind === ExecutionKind.notRun) {
    return {
      ...base,
      exitCode: null,
      startedAt: null,
      finishedAt: null,
      durationMs: null,
      logPath: null,
      notRunReason: execution.reason,
    };
  }
  return {
    ...base,
    exitCode: execution.exitCode,
    startedAt: formatISO(execution.interval.start),
    finishedAt: formatISO(execution.interval.end),
    durationMs: durationMs(execution.interval.start, execution.interval.end),
    logPath: path.relative(projectRoot, execution.logPath),
    notRunReason: null,
  };
}

export function buildJsonReport(
  run: RunResult,
  context: ReporterContext,
): JsonReport {
  const verdict = verdictOf(run, context.failOnWarnings);
  return {
    schemaVersion: REPORT_SCHEMA_VERSION,
    tool: { name: TOOL_NAME, version: context.toolVersion },
    title: context.title,
    startedAt: formatISO(run.interval.start),
    finishedAt: formatISO(run.interval.end),
    durationMs: durationMs(run.interval.start, run.interval.end),
    verdict: { label: verdict.label, exitCode: verdict.exitCode },
    failOnWarnings: context.failOnWarnings,
    scope: {
      selected: run.scope.selected,
      total: run.scope.total,
      filters: {
        suites: [...run.scope.filters.suites],
        tags: [...run.scope.filters.tags],
        excludeTags: [...run.scope.filters.excludeTags],
      },
    },
    bail: run.bail === null ? null : { ...run.bail },
    suites: run.entries.map((entry) =>
      toReportSuite(entry, context.projectRoot),
    ),
  };
}

export function createJsonReportReporter(context: ReporterContext): Reporter {
  return {
    runStarted: () => undefined,
    suiteStarted: () => undefined,
    suiteProgress: () => undefined,
    suiteFinished: () => undefined,
    runStopping: () => undefined,
    runFinished: async (event) => {
      const report = buildJsonReport(event.run, context);
      await mkdir(context.outputDir, { recursive: true });
      const file = path.join(context.outputDir, REPORT_FILE_NAME);
      await writeFile(file, `${JSON.stringify(report, null, JSON_INDENT)}\n`);
    },
    runAborted: () => undefined,
  };
}

export const jsonReportReporter: ReporterDefinition = {
  name: JSON_REPORT_REPORTER,
  terminal: false,
  create: createJsonReportReporter,
};
