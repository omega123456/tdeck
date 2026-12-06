import {
  array,
  boolean,
  integer,
  literal,
  null_,
  nullable,
  number,
  picklist,
  pipe,
  strictObject,
  string,
  union,
  type InferOutput,
} from 'valibot';
import { CoverageStatus } from '../model/coverage.ts';
import { NotRunReason } from '../model/run.ts';
import { SuiteState } from '../model/suite-state.ts';

export const REPORT_SCHEMA_VERSION = 1;

const FINISHED_STATES = [
  SuiteState.passed,
  SuiteState.failed,
  SuiteState.warned,
  SuiteState.cancelled,
  SuiteState.notRun,
  SuiteState.interrupted,
] as const;

const CountsSchema = strictObject({
  passed: pipe(number(), integer()),
  failed: pipe(number(), integer()),
  flaky: pipe(number(), integer()),
  skipped: pipe(number(), integer()),
});

const FailureLocationSchema = strictObject({
  file: string(),
  line: pipe(number(), integer()),
});

const ReportFailureSchema = strictObject({
  location: nullable(FailureLocationSchema),
  test: string(),
  message: array(string()),
});

const ReportFileWarningSchema = strictObject({
  label: string(),
  file: string(),
  count: pipe(number(), integer()),
  firstMessage: string(),
});

const ReportDetailWarningSchema = strictObject({
  label: string(),
  file: null_(),
  count: pipe(number(), integer()),
  detail: string(),
});

const ReportWarningSchema = union([
  ReportFileWarningSchema,
  ReportDetailWarningSchema,
]);

const ReportCoverageMetricSchema = strictObject({
  name: string(),
  value: number(),
  gate: nullable(number()),
  met: boolean(),
});

const ReportFileBelowGateSchema = strictObject({
  file: string(),
  metric: ReportCoverageMetricSchema,
});

const ReportCoverageSchema = strictObject({
  status: picklist(Object.values(CoverageStatus)),
  metrics: array(ReportCoverageMetricSchema),
  filesBelowGate: array(ReportFileBelowGateSchema),
});

const ReportSuiteSchema = strictObject({
  key: string(),
  name: string(),
  runner: string(),
  state: picklist(FINISHED_STATES),
  counts: CountsSchema,
  failures: array(ReportFailureSchema),
  warnings: array(ReportWarningSchema),
  coverage: ReportCoverageSchema,
  exitCode: nullable(pipe(number(), integer())),
  startedAt: nullable(string()),
  finishedAt: nullable(string()),
  durationMs: nullable(number()),
  logPath: nullable(string()),
  notRunReason: nullable(picklist(Object.values(NotRunReason))),
});

const FiltersSchema = strictObject({
  suites: array(string()),
  tags: array(string()),
  excludeTags: array(string()),
});

const ScopeSchema = strictObject({
  selected: pipe(number(), integer()),
  total: pipe(number(), integer()),
  filters: FiltersSchema,
});

const BailSchema = strictObject({
  triggerSuite: string(),
  failureCount: pipe(number(), integer()),
  cancelledCount: pipe(number(), integer()),
  notRunCount: pipe(number(), integer()),
});

const VerdictSchema = strictObject({
  label: string(),
  exitCode: pipe(number(), integer()),
});

const ToolSchema = strictObject({
  name: string(),
  version: string(),
});

export const ReportSchema = strictObject({
  schemaVersion: literal(REPORT_SCHEMA_VERSION),
  tool: ToolSchema,
  title: string(),
  startedAt: string(),
  finishedAt: string(),
  durationMs: number(),
  verdict: VerdictSchema,
  failOnWarnings: boolean(),
  scope: ScopeSchema,
  bail: nullable(BailSchema),
  suites: array(ReportSuiteSchema),
});

export type JsonReport = InferOutput<typeof ReportSchema>;
export type JsonReportSuite = InferOutput<typeof ReportSuiteSchema>;
export type JsonReportWarning = InferOutput<typeof ReportWarningSchema>;
