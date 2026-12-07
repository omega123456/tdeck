import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  array,
  looseObject,
  number,
  optional,
  parse,
  string,
  type InferOutput,
} from 'valibot';
import { countOutcomes, type Outcome } from '../../model/counts.ts';
import type { FailureLocation, TestFailure } from '../../model/failure.ts';
import type {
  FileOutput,
  ResultAdapter,
  ResultAdapterContext,
  ResultReport,
} from '../../plugins/contracts.ts';
import { messageLines } from '../failure-text.ts';
import { projectPath } from '../report-paths.ts';
import { mergeReports } from './merge.ts';

export const PLAYWRIGHT_JSON_FORMAT = 'playwright-json';

const SETUP_TEST_NAME = 'Playwright setup';

const OUTCOME_BY_STATUS: ReadonlyMap<string, Outcome> = new Map([
  ['expected', 'passed'],
  ['unexpected', 'failed'],
  ['flaky', 'flaky'],
  ['skipped', 'skipped'],
]);

const ErrorSchema = looseObject({
  message: optional(string(), ''),
  location: optional(looseObject({ file: string(), line: number() })),
});

const OutputChunk = looseObject({ text: optional(string(), '') });

const ResultSchema = looseObject({
  error: optional(ErrorSchema),
  stderr: optional(array(OutputChunk), []),
});

const TestSchema = looseObject({
  status: string(),
  results: array(ResultSchema),
});

const SpecSchema = looseObject({
  title: string(),
  file: string(),
  line: number(),
  tests: array(TestSchema),
});

interface SuiteNode {
  readonly specs: InferOutput<typeof SpecSchema>[];
  readonly suites: SuiteNode[];
}

const SuiteSchema = looseObject({
  specs: optional(array(SpecSchema), []),
  suites: optional(array(looseObject({})), []),
});

const ReportSchema = looseObject({
  config: looseObject({ rootDir: string() }),
  suites: array(looseObject({})),
  errors: optional(array(ErrorSchema), []),
});

type Spec = InferOutput<typeof SpecSchema>;
type TestEntry = InferOutput<typeof TestSchema>;
type PlaywrightError = InferOutput<typeof ErrorSchema>;

interface Entry {
  readonly spec: Spec;
  readonly test: TestEntry;
}

interface ReportContext {
  readonly adapter: ResultAdapterContext;
  readonly rootDir: string;
}

const suiteNode = (raw: unknown): SuiteNode => {
  const suite = parse(SuiteSchema, raw);
  return { specs: suite.specs, suites: suite.suites.map(suiteNode) };
};

const collectSpecs = (suites: readonly SuiteNode[]): Spec[] =>
  suites.flatMap((suite) => [...suite.specs, ...collectSpecs(suite.suites)]);

const specLocation = (spec: Spec, context: ReportContext): FailureLocation => ({
  file: projectPath(context.adapter, path.join(context.rootDir, spec.file)),
  line: spec.line,
});

function errorLocation(
  error: PlaywrightError,
  fallback: FailureLocation | null,
  context: ReportContext,
): FailureLocation | null {
  if (error.location === undefined) return fallback;
  return {
    file: projectPath(context.adapter, error.location.file),
    line: error.location.line,
  };
}

const lastError = (test: TestEntry): PlaywrightError =>
  test.results.findLast((result) => result.error !== undefined)?.error ?? {
    message: '',
  };

function testFailure(entry: Entry, context: ReportContext): TestFailure {
  const error = lastError(entry.test);
  return {
    location: errorLocation(error, specLocation(entry.spec, context), context),
    test: entry.spec.title,
    message: messageLines(error.message),
  };
}

const setupFailure = (
  error: PlaywrightError,
  context: ReportContext,
): TestFailure => ({
  location: errorLocation(error, null, context),
  test: SETUP_TEST_NAME,
  message: messageLines(error.message),
});

const outcomeOf = (entry: Entry): Outcome | undefined =>
  OUTCOME_BY_STATUS.get(entry.test.status);

const stderrText = (entry: Entry): string =>
  entry.test.results
    .flatMap((result) => result.stderr.map((chunk) => chunk.text))
    .join('');

function outputsOf(entries: readonly Entry[], context: ReportContext) {
  const withOutput = entries.filter((entry) => stderrText(entry).length > 0);
  const byFile = Map.groupBy(
    withOutput,
    (entry) => specLocation(entry.spec, context).file,
  );
  return [...byFile].map(([file, fileEntries]): FileOutput => ({
    file: file,
    output: fileEntries.map(stderrText).join('\n'),
  }));
}

async function readReport(
  file: string,
  adapter: ResultAdapterContext,
): Promise<ResultReport> {
  const report = parse(ReportSchema, JSON.parse(await readFile(file, 'utf8')));
  const context = {
    adapter: adapter,
    rootDir: adapter.toHost(report.config.rootDir),
  };
  const entries = collectSpecs(report.suites.map(suiteNode)).flatMap((spec) =>
    spec.tests.map((test) => ({ spec: spec, test: test })),
  );
  const outcomes = entries
    .map(outcomeOf)
    .filter((outcome) => outcome !== undefined);
  return {
    counts: countOutcomes(outcomes),
    failures: [
      ...entries
        .filter((entry) => outcomeOf(entry) === 'failed')
        .map((entry) => testFailure(entry, context)),
      ...report.errors.map((error) => setupFailure(error, context)),
    ],
    outputs: outputsOf(entries, context),
  };
}

export const playwrightJsonAdapter: ResultAdapter = {
  name: PLAYWRIGHT_JSON_FORMAT,
  read: async (context) =>
    mergeReports(
      await Promise.all(context.files.map((file) => readReport(file, context))),
    ),
};
