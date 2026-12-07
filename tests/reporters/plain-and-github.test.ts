import { expect, test } from 'vitest';
import { emptyCounts } from '../../src/model/counts.ts';
import {
  coverageNoReport,
  coverageNotConfigured,
  coverageSkipped,
} from '../../src/model/coverage.ts';
import { failureIn } from '../../src/model/failure.ts';
import {
  countReading,
  percentReading,
  phaseReading,
} from '../../src/model/progress.ts';
import {
  ExecutionKind,
  NO_FILTERS,
  SuiteTermination,
  type RunResult,
} from '../../src/model/run.ts';
import {
  coverageReportMissing,
  warningInFile,
} from '../../src/model/warning.ts';
import type { ReporterContext } from '../../src/plugins/contracts.ts';
import { createGitHubReporter } from '../../src/reporters/github.ts';
import { createPlainReporter } from '../../src/reporters/plain.ts';
import { FakeStream, STARTED_AT, suiteInterval } from '../builders.ts';
import {
  failedSummaryRun,
  OUTPUT_DIR,
  PROJECT_ROOT,
} from './wireframe-data.ts';

const contextFor = (
  stdout: FakeStream,
  failOnWarnings = false,
): ReporterContext => ({
  stdout: stdout,
  stderr: new FakeStream({ isTTY: false, columns: 80, rows: 24 }),
  outputDir: OUTPUT_DIR,
  projectRoot: PROJECT_ROOT,
  env: {},
  title: 'myapp',
  failOnWarnings: failOnWarnings,
  toolVersion: '0.1.0',
  terminal: null,
});

test('plain reporter prints start/finish lines, untruncated ASCII details, and footer', () => {
  const stdout = new FakeStream({ isTTY: false, columns: 80, rows: 24 });
  const reporter = createPlainReporter(contextFor(stdout));
  const run = failedSummaryRun();
  reporter.runStarted({
    suites: run.entries.map((entry) => entry.suite),
    scope: run.scope,
    startedAt: STARTED_AT,
  });
  for (const entry of run.entries) {
    if (entry.result.execution.kind === ExecutionKind.ran) {
      reporter.suiteStarted({ suite: entry.suite, startedAt: STARTED_AT });
    }
    reporter.suiteFinished({ suite: entry.suite, result: entry.result });
  }
  reporter.runFinished({ run: run });

  const lines = stdout.output.trimEnd().split('\n');
  expect(lines[0]).toBe('tdeck: start');
  expect(lines).toContain('frontend (Vitest): start');
  expect(lines).toContain(
    'frontend (Vitest): warnings, 212 passed, 31s, lines 92.1/90 functions 90.4/90 statements 91.8/90',
  );
  expect(lines).toContain(
    'billing (PHPUnit): failed, 41 passed, 3 failed, 40s, lines 88.0/90 branches 72.4/70',
  );
  expect(lines).toContain('api (pytest): cancelled, 57 passed, 18s');
  expect(lines).toContain('e2e (Playwright): not run, stopped by bail');
  expect(lines).toContain(
    '      billing   src/Invoice/Tax/ReducedRateCalculator.php  lines 64.2/90',
  );
  expect(lines).toContain('  ! Warnings  4 in 2 labels');
  expect(lines).toContain('  x billing   tests/Unit/InvoiceTest.php:48');
  expect(lines).toContain('      +7.0');
  expect(lines.at(-1)).toBe(
    'tdeck: FAILED   exit 1   logs test-results/logs/   report test-results/tdeck-report.json',
  );
});

const UNIT_SUITE = { key: 'unit', name: 'unit', runner: 'vitest' };
const API_SUITE = { key: 'api', name: 'api', runner: 'pytest' };
const FILES_DONE = 12;
const FILES_TOTAL = 40;
const API_PERCENT = 37;

test('plain reporter prints a progress line per change with count, files left and the finished file', () => {
  const stdout = new FakeStream({ isTTY: false, columns: 80, rows: 24 });
  const reporter = createPlainReporter(contextFor(stdout));
  const progress = [
    { suite: UNIT_SUITE, reading: phaseReading('building') },
    {
      suite: UNIT_SUITE,
      reading: countReading({ done: 0, total: FILES_TOTAL }),
    },
    {
      suite: UNIT_SUITE,
      reading: countReading({
        done: FILES_DONE,
        total: FILES_TOTAL,
        file: 'src/math.test.ts',
      }),
    },
    {
      suite: API_SUITE,
      reading: percentReading({
        percent: API_PERCENT,
        file: 'tests/test_a.py',
      }),
    },
    { suite: API_SUITE, reading: percentReading({ percent: API_PERCENT }) },
    {
      suite: UNIT_SUITE,
      reading: countReading({ done: FILES_DONE, total: null, file: 'b.ts' }),
    },
  ];
  progress.forEach((event) => reporter.suiteProgress(event));

  expect(stdout.output.trimEnd().split('\n')).toEqual([
    'unit (vitest): building',
    'unit (vitest): 0/40, 40 left',
    'unit (vitest): 12/40, 28 left, src/math.test.ts',
    'api (pytest): 37%, tests/test_a.py',
    'api (pytest): 37%',
    'unit (vitest): 12 done, b.ts',
  ]);
});

test('plain reporter drops a progress line identical to the previous one for the same suite', () => {
  const stdout = new FakeStream({ isTTY: false, columns: 80, rows: 24 });
  const reporter = createPlainReporter(contextFor(stdout));
  const unitReading = countReading({ done: FILES_DONE, total: FILES_TOTAL });
  const apiReading = percentReading({ percent: API_PERCENT });
  reporter.suiteProgress({ suite: UNIT_SUITE, reading: unitReading });
  reporter.suiteProgress({ suite: API_SUITE, reading: apiReading });
  reporter.suiteProgress({ suite: UNIT_SUITE, reading: unitReading });
  reporter.suiteProgress({ suite: API_SUITE, reading: apiReading });

  expect(stdout.output.trimEnd().split('\n')).toEqual([
    'unit (vitest): 12/40, 28 left',
    'api (pytest): 37%',
  ]);
});

const simpleExecution = (termination: SuiteTermination | null = null) => ({
  kind: ExecutionKind.ran,
  exitCode: 0,
  interval: suiteInterval(),
  logPath: `${OUTPUT_DIR}/logs/x.log`,
  termination: termination,
});

test('plain reporter handles no-tests-run, coverage skipped/no-report, and interrupted suites', () => {
  const stdout = new FakeStream({ isTTY: false, columns: 80, rows: 24 });
  const reporter = createPlainReporter(contextFor(stdout));
  const empty = {
    counts: emptyCounts(),
    failures: [],
    warnings: [],
    coverage: coverageNotConfigured,
    execution: simpleExecution(),
  };
  const onePassed = { ...empty, counts: { ...emptyCounts(), passed: 1 } };
  reporter.suiteFinished({
    suite: { key: 'docs', name: 'docs', runner: 'Vitest' },
    result: empty,
  });
  reporter.suiteFinished({
    suite: { key: 'api', name: 'api', runner: 'pytest' },
    result: { ...onePassed, coverage: coverageSkipped },
  });
  reporter.suiteFinished({
    suite: { key: 'core', name: 'core', runner: 'nextest' },
    result: { ...onePassed, coverage: coverageNoReport },
  });
  reporter.suiteFinished({
    suite: { key: 'e2e', name: 'e2e', runner: 'Playwright' },
    result: {
      ...empty,
      execution: simpleExecution(SuiteTermination.interrupted),
    },
  });
  expect(stdout.output.trimEnd().split('\n')).toEqual([
    'docs (Vitest): no tests run, 31s',
    'api (pytest): passed, 1 passed, 31s, coverage skipped (--no-coverage)',
    'core (nextest): warnings, 1 passed, 31s, coverage no report',
    'e2e (Playwright): interrupted, 31s',
  ]);
});

test('github reporter emits escaped ::error and ::warning annotations before ::group::Details', () => {
  const stdout = new FakeStream({ isTTY: false, columns: 80, rows: 24 });
  const reporter = createGitHubReporter(contextFor(stdout));
  const run = failedSummaryRun();
  reporter.runStarted({
    suites: run.entries.map((entry) => entry.suite),
    scope: run.scope,
    startedAt: STARTED_AT,
  });
  reporter.runFinished({ run: run });

  const lines = stdout.output.trimEnd().split('\n');
  const firstError = lines.indexOf(
    '::error file=tests/Unit/InvoiceTest.php,line=48,title=billing::it applies the reduced VAT rate%0AFailed asserting that 19.0 is identical to 7.0.',
  );
  const syntheticError = lines.indexOf(
    '::error title=core::coverage below gate%0Afull output in test-results/logs/core.log',
  );
  const fileWarning = lines.indexOf(
    '::warning file=src/tests/refresh.test.tsx,title=frontend::React act(...) not wrapped (2)%0AAn update to FilesTree inside a test was not wrapped in act(...).',
  );
  const groupStart = lines.indexOf('::group::Details');
  const groupEnd = lines.indexOf('::endgroup::');

  expect(firstError).toBeGreaterThan(-1);
  expect(syntheticError).toBeGreaterThan(firstError);
  expect(fileWarning).toBeGreaterThan(syntheticError);
  expect(groupStart).toBeGreaterThan(fileWarning);
  expect(groupEnd).toBeGreaterThan(groupStart);
  expect(lines.at(-1)).toBe(
    'tdeck: FAILED   exit 1   logs test-results/logs/   report test-results/tdeck-report.json',
  );
});

test('github reporter escapes special characters and omits file= for file-less warnings', () => {
  const stdout = new FakeStream({ isTTY: false, columns: 80, rows: 24 });
  const reporter = createGitHubReporter(contextFor(stdout));
  const run: RunResult = {
    entries: [
      {
        suite: { key: 'a:b,c', name: 'a:b,c', runner: 'stub' },
        result: {
          counts: { ...emptyCounts(), failed: 1 },
          failures: [
            failureIn('a:b,c', {
              location: { file: 'dir/a,b:c%d.ts', line: 1 },
              test: '100% broken\nline',
              message: ['msg%1\r\nmsg2'],
            }),
          ],
          warnings: [
            coverageReportMissing({
              suite: 'a:b,c',
              expectedPath: 'test-results/cov.json',
            }),
            warningInFile(
              { label: 'warn', suite: 'a:b,c' },
              { file: 'src/x.ts', count: 1, firstMessage: '50% chance' },
            ),
          ],
          coverage: coverageNoReport,
          execution: {
            kind: ExecutionKind.ran,
            exitCode: 1,
            interval: suiteInterval(),
            logPath: `${OUTPUT_DIR}/logs/a.log`,
            termination: null,
          },
        },
      },
    ],
    interval: suiteInterval(),
    interrupted: false,
    scope: { selected: 1, total: 1, filters: NO_FILTERS },
    bail: null,
  };
  reporter.runFinished({ run: run });
  expect(stdout.output).toContain(
    '::error file=dir/a%2Cb%3Ac%25d.ts,line=1,title=a%3Ab%2Cc::100%25 broken%0Aline%0Amsg%251%0D%0Amsg2',
  );
  expect(stdout.output).toContain(
    '::warning title=a%3Ab%2Cc::coverage report missing (1)%0Aexpected test-results/cov.json',
  );
  expect(stdout.output).toContain(
    '::warning file=src/x.ts,title=a%3Ab%2Cc::warn (1)%0A50%25 chance',
  );
});
