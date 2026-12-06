import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { stripVTControlCharacters } from 'node:util';
import { Ajv } from 'ajv';
import { addHours, addMinutes, addSeconds } from 'date-fns';
import { afterEach, expect, test, vi } from 'vitest';
import { AUTO_REPORTER } from '../../src/config/schema.ts';
import { phaseReading } from '../../src/model/progress.ts';
import {
  Charset,
  StopReason,
  type ReporterContext,
  type ReporterDefinition,
} from '../../src/plugins/contracts.ts';
import { Registry } from '../../src/plugins/registry.ts';
import {
  autoReporterName,
  chooseReporters,
} from '../../src/reporters/choose.ts';
import { GITHUB_REPORTER, githubReporter } from '../../src/reporters/github.ts';
import {
  createJsonReportReporter,
  JSON_REPORT_REPORTER,
  jsonReportReporter,
  REPORT_FILE_NAME,
} from '../../src/reporters/json-report.ts';
import {
  createLiveReporter,
  LIVE_REPORTER,
  liveReporter,
} from '../../src/reporters/live.ts';
import { PLAIN_REPORTER, plainReporter } from '../../src/reporters/plain.ts';
import { formatDuration, painterFor } from '../../src/reporters/view/format.ts';
import { charsetFor } from '../../src/reporters/view/glyphs.ts';
import { FakeStream, STARTED_AT } from '../builders.ts';
import { fakeReporter } from '../fakes.ts';
import {
  failedOnWarningsRun,
  failedSummaryRun,
  OUTPUT_DIR,
  PANEL_COLS_72,
  PROJECT_ROOT,
} from './wireframe-data.ts';

const SHORT_ROWS = 6;
const NORMAL_ROWS = 20;
const TICK_INTERVAL_MS = 50;
const ONE_HOUR = 1;
const TWO_MINUTES = 2;
const FIVE_SECONDS = 5;

const tempDirs: string[] = [];

afterEach(() => {
  vi.useRealTimers();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tdeck-rep-'));
  tempDirs.push(dir);
  return dir;
}

const reporterContext = (
  stdout: FakeStream,
  overrides: Partial<ReporterContext> = {},
): ReporterContext => ({
  stdout: stdout,
  stderr: new FakeStream({ isTTY: false, columns: 80, rows: 24 }),
  outputDir: OUTPUT_DIR,
  projectRoot: PROJECT_ROOT,
  env: {},
  title: 'myapp',
  failOnWarnings: false,
  toolVersion: '0.1.0',
  terminal: {
    charset: Charset.unicode,
    size: () => ({ columns: stdout.columns, rows: stdout.rows }),
  },
  ...overrides,
});

test('live reporter draws synchronized frames, ticks spinner, replaces with summary, and skips summary on abort', () => {
  vi.useFakeTimers();
  const stdout = new FakeStream({
    isTTY: true,
    columns: PANEL_COLS_72,
    rows: NORMAL_ROWS,
  });
  const reporter = createLiveReporter(reporterContext(stdout), {
    now: () => addSeconds(STARTED_AT, FIVE_SECONDS),
    intervalMs: TICK_INTERVAL_MS,
  });
  const run = failedSummaryRun();
  reporter.runStarted({
    suites: run.entries.map((entry) => entry.suite),
    scope: run.scope,
    startedAt: STARTED_AT,
  });
  reporter.suiteStarted({ suite: run.entries[0].suite, startedAt: STARTED_AT });
  reporter.suiteProgress({
    suite: run.entries[0].suite,
    reading: phaseReading('compiling'),
  });
  vi.advanceTimersByTime(TICK_INTERVAL_MS);
  reporter.suiteFinished({
    suite: run.entries[0].suite,
    result: run.entries[0].result,
  });
  reporter.runStopping({ reason: StopReason.bail, cancelsRunning: true });
  reporter.runFinished({ run: run });

  expect(stdout.output).toContain('\x1b[?2026h');
  expect(stripVTControlCharacters(stdout.output)).toContain('compiling');
  expect(stripVTControlCharacters(stdout.output)).toContain('FAILED   exit 1');

  const abortedOut = new FakeStream({
    isTTY: true,
    columns: PANEL_COLS_72,
    rows: NORMAL_ROWS,
  });
  const aborted = createLiveReporter(reporterContext(abortedOut), {
    intervalMs: 0,
  });
  aborted.runStarted({
    suites: run.entries.map((entry) => entry.suite),
    scope: run.scope,
    startedAt: STARTED_AT,
  });
  aborted.runAborted({ abortedAt: STARTED_AT });
  expect(abortedOut.output).not.toContain('exit 1');
});

test('live reporter falls back to plain output when terminal height is below 8 rows', () => {
  const stdout = new FakeStream({
    isTTY: true,
    columns: PANEL_COLS_72,
    rows: SHORT_ROWS,
  });
  const reporter = createLiveReporter(reporterContext(stdout));
  const run = failedSummaryRun();
  reporter.runStarted({
    suites: run.entries.map((entry) => entry.suite),
    scope: run.scope,
    startedAt: STARTED_AT,
  });
  reporter.suiteStarted({ suite: run.entries[0].suite, startedAt: STARTED_AT });
  reporter.suiteFinished({
    suite: run.entries[0].suite,
    result: run.entries[0].result,
  });
  reporter.runFinished({ run: run });

  expect(stdout.output).toContain('tdeck: start');
  expect(stdout.output).toContain('frontend (Vitest): start');
  expect(stdout.output).not.toContain('\x1b[?2026h');
});

test('autoReporterName detects github, plain, and live from stdout and env', () => {
  const tty = new FakeStream({ isTTY: true, columns: 80, rows: 24 });
  const piped = new FakeStream({ isTTY: false, columns: 80, rows: 24 });

  expect(autoReporterName({ stdout: tty, env: {} })).toBe(LIVE_REPORTER);
  expect(autoReporterName({ stdout: piped, env: {} })).toBe(PLAIN_REPORTER);
  expect(autoReporterName({ stdout: tty, env: { CI: '1' } })).toBe(
    PLAIN_REPORTER,
  );
  expect(autoReporterName({ stdout: tty, env: { TERM: 'dumb' } })).toBe(
    PLAIN_REPORTER,
  );
  expect(
    autoReporterName({ stdout: piped, env: { GITHUB_ACTIONS: 'true' } }),
  ).toBe(GITHUB_REPORTER);
});

test('chooseReporters stacks extra reporters and always includes json-report', () => {
  const tty = new FakeStream({ isTTY: true, columns: 80, rows: 24 });
  const piped = new FakeStream({ isTTY: false, columns: 80, rows: 24 });
  const registry = new Registry<ReporterDefinition>('reporter');
  [liveReporter, plainReporter, githubReporter, jsonReportReporter].forEach(
    (entry) => registry.register(entry),
  );
  registry.register(fakeReporter('slack'));

  const chosen = chooseReporters({
    selection: { terminal: AUTO_REPORTER, extras: ['slack'] },
    registry: registry,
    context: {
      stdout: tty,
      stderr: piped,
      outputDir: OUTPUT_DIR,
      projectRoot: PROJECT_ROOT,
      env: {},
      title: 'myapp',
      failOnWarnings: false,
      toolVersion: '0.1.0',
    },
  });
  expect(chosen.terminalName).toBe(LIVE_REPORTER);
  expect(chosen.extras.map((extra) => extra.name)).toEqual([
    'slack',
    JSON_REPORT_REPORTER,
  ]);
});

test('json-report writes valid JSON matching schema/report.json on runFinished and skips runAborted', async () => {
  const dir = tempDir();
  const outDir = path.join(dir, 'test-results');
  const stdout = new FakeStream({ isTTY: false, columns: 80, rows: 24 });
  const reporter = createJsonReportReporter(
    reporterContext(stdout, {
      outputDir: outDir,
      projectRoot: PROJECT_ROOT,
      terminal: null,
    }),
  );

  await reporter.runAborted({ abortedAt: STARTED_AT });
  const reportFile = path.join(outDir, REPORT_FILE_NAME);
  expect(existsSync(reportFile)).toBe(false);

  await reporter.runFinished({ run: failedSummaryRun() });
  const written = JSON.parse(readFileSync(reportFile, 'utf8'));
  const schemaPath = path.join(import.meta.dirname, '../../schema/report.json');
  const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
  const ajv = new Ajv({ strict: false });
  const validate = ajv.compile(schema);
  expect(validate(written)).toBe(true);
  expect(written.schemaVersion).toBe(1);
  expect(written.verdict).toEqual({ label: 'FAILED', exitCode: 1 });
  expect(written.suites.at(-1).logPath).toBeNull();
  expect(written.suites.at(-1).notRunReason).toBe('stopped by bail');

  await reporter.runFinished({ run: failedOnWarningsRun() });
  const warningsReport = JSON.parse(readFileSync(reportFile, 'utf8'));
  expect(validate(warningsReport)).toBe(true);
});

test('charsetFor, formatDuration hours, and painterFor honour platform, Writable streams, and NO_COLOR', () => {
  expect(charsetFor({}, 'darwin')).toBe(Charset.unicode);
  expect(charsetFor({}, 'win32')).toBe(Charset.ascii);
  expect(charsetFor({ WT_SESSION: '1' }, 'win32')).toBe(Charset.unicode);
  expect(
    formatDuration({
      start: STARTED_AT,
      end: addSeconds(
        addMinutes(addHours(STARTED_AT, ONE_HOUR), TWO_MINUTES),
        FIVE_SECONDS,
      ),
    }),
  ).toBe('1h 02m 05s');

  const tty = new FakeStream({ isTTY: true, columns: 80, rows: 24 });
  expect(painterFor(tty, { NO_COLOR: '1' }).paint('hi', ['red'])).toBe('hi');
  expect(painterFor(tty, { TERM: 'dumb' }).paint('hi', ['red'])).toBe('hi');
  const stream = new PassThrough();
  expect(painterFor(stream, {}).paint('hi', ['red'])).toBe('hi');
});
