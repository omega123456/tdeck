import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { addSeconds } from 'date-fns';
import { afterEach, expect, test } from 'vitest';
import { istanbulSummaryAdapter } from '../../src/adapters/coverage/istanbul-summary.ts';
import { junitAdapter } from '../../src/adapters/results/junit.ts';
import {
  CoverageSetupKind,
  StepRole,
  type ResolvedSuite,
} from '../../src/config/resolved.ts';
import {
  NO_FILTERS,
  type RunResult,
  type SuiteResult,
} from '../../src/model/run.ts';
import { argvCommand } from '../../src/plugins/contracts.ts';
import { MarkerProgressReader } from '../../src/progress/marker.ts';
import { githubAnnotations } from '../../src/reporters/github.ts';
import { plainDetailLines } from '../../src/reporters/plain.ts';
import {
  LiveProcesses,
  TERMINATION_GRACE_MS,
  treeSignalsFor,
} from '../../src/run/process-tree.ts';
import { executeSuite } from '../../src/run/suite-executor.ts';
import { regexDetector } from '../../src/warnings/regex-detector.ts';
import { FakeStream, STARTED_AT } from '../builders.ts';
import { unusedContainerSessions } from '../fakes.ts';

const TWO_SUITES = 2;
const TERM_COLS = 80;
const TERM_ROWS = 24;
const FAILING_JUNIT =
  '<testsuite name="s"><testcase classname="a.test.ts" name="fails" file="a.test.ts"><failure message="boom">boom\n    at a.test.ts:1:1</failure><system-err>Warning: deprecated</system-err></testcase></testsuite>';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tdeck-name-'));
  tempDirs.push(dir);
  return dir;
}

const makeContext = (root: string) => {
  let ticks = 0;
  return {
    projectRoot: root,
    signal: new AbortController().signal,
    processes: new LiveProcesses(),
    tree: {
      signals: treeSignalsFor(process.platform),
      graceMs: TERMINATION_GRACE_MS,
    },
    platform: process.platform,
    containers: unusedContainerSessions(root),
    now: () => {
      ticks += 1;
      return addSeconds(STARTED_AT, ticks);
    },
    onReading: () => undefined,
  };
};

const stepOf = (dir: string, code: string) => ({
  role: StepRole.main,
  command: argvCommand([process.execPath, '-e', code]),
  cwd: dir,
  env: {},
  phase: 'running',
  runsAfterMainFailure: false,
  container: null,
});

function makeSuite(
  dir: string,
  overrides: Partial<ResolvedSuite>,
): ResolvedSuite {
  const resultsGlob = path.join(dir, 'reports', '*.xml');
  return {
    key: 'core',
    name: 'Core API',
    runner: 'stub',
    cwd: dir,
    container: null,
    tags: [],
    exclusive: false,
    steps: [],
    progress: new MarkerProgressReader(),
    results: { adapter: junitAdapter, path: resultsGlob },
    coverage: { kind: CoverageSetupKind.notConfigured },
    warnings: [],
    failureLocation: null,
    reportFiles: [resultsGlob],
    logPath: path.join(dir, 'logs', 'core.log'),
    ...overrides,
  };
}

function displayNameSuites(dir: string) {
  const report = path.join(dir, 'reports', 'fail.xml');
  const writeJunit = `import("node:fs").then(fs => { fs.mkdirSync(${JSON.stringify(path.dirname(report))}, { recursive: true }); fs.writeFileSync(${JSON.stringify(report)}, ${JSON.stringify(FAILING_JUNIT)}); process.exit(1); })`;
  const primary = makeSuite(dir, {
    key: 'core',
    name: 'Core API',
    steps: [stepOf(dir, writeJunit)],
    coverage: {
      kind: CoverageSetupKind.measure,
      adapter: istanbulSummaryAdapter,
      path: path.join(dir, 'missing-cov.json'),
      gates: {},
    },
    warnings: [
      {
        detector: regexDetector,
        label: 'Deprecation',
        options: { pattern: 'deprecated' },
      },
    ],
  });
  const synthetic = makeSuite(dir, {
    key: 'synth',
    name: 'Synthetic Suite',
    steps: [stepOf(dir, 'process.exit(1)')],
    logPath: path.join(dir, 'logs', 'synth.log'),
  });
  return { primary: primary, synthetic: synthetic };
}

function runOf(
  pairs: readonly {
    readonly suite: ResolvedSuite;
    readonly result: SuiteResult;
  }[],
): RunResult {
  return {
    entries: pairs.map(({ suite, result }) => ({
      suite: { key: suite.key, name: suite.name, runner: suite.runner },
      result: result,
    })),
    interval: { start: STARTED_AT, end: STARTED_AT },
    interrupted: false,
    scope: { selected: TWO_SUITES, total: TWO_SUITES, filters: NO_FILTERS },
    bail: null,
  };
}

function detailsOf(dir: string, run: RunResult): string[] {
  const stream = new FakeStream({
    isTTY: false,
    columns: TERM_COLS,
    rows: TERM_ROWS,
  });
  return plainDetailLines(run, {
    stdout: stream,
    stderr: stream,
    outputDir: path.join(dir, 'test-results'),
    projectRoot: dir,
    env: {},
    title: 'app',
    failOnWarnings: false,
    toolVersion: '0.1.0',
    terminal: null,
  });
}

test('executeSuite stamps display name on failures, warnings, summary details, and GitHub annotations', async () => {
  const dir = tempDir();
  const { primary, synthetic } = displayNameSuites(dir);
  const primaryResult = await executeSuite(primary, makeContext(dir));
  const synthResult = await executeSuite(synthetic, makeContext(dir));

  expect(primaryResult.failures.map((item) => item.suite)).toEqual([
    'Core API',
  ]);
  expect(primaryResult.warnings.map((item) => item.suite)).toEqual([
    'Core API',
    'Core API',
  ]);
  expect(synthResult.failures.map((item) => item.suite)).toEqual([
    'Synthetic Suite',
  ]);

  const run = runOf([
    { suite: primary, result: primaryResult },
    { suite: synthetic, result: synthResult },
  ]);
  expect(githubAnnotations(run)).toEqual([
    '::error file=a.test.ts,line=1,title=Core API::fails%0Aboom',
    '::error title=Synthetic Suite::exited with code 1%0Afull output in logs/synth.log',
    '::warning file=a.test.ts,title=Core API::Deprecation (1)%0AWarning: deprecated',
    '::warning title=Core API::coverage report missing (1)%0Aexpected missing-cov.json',
  ]);
  const details = detailsOf(dir, run);
  expect(details.some((line) => line.includes('x Core API  a.test.ts:1'))).toBe(
    true,
  );
  expect(details.some((line) => line.includes('x Synthetic Suite'))).toBe(true);
  expect(details.some((line) => line.endsWith('Core API'))).toBe(true);
});
