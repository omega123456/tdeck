import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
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
import { CoverageStatus } from '../../src/model/coverage.ts';
import {
  ProgressKind,
  type ProgressReading,
} from '../../src/model/progress.ts';
import { ExecutionKind, SuiteTermination } from '../../src/model/run.ts';
import { SuiteState, suiteState } from '../../src/model/suite-state.ts';
import { COVERAGE_REPORT_MISSING } from '../../src/model/warning.ts';
import {
  argvCommand,
  packageBinaryCommand,
} from '../../src/plugins/contracts.ts';
import { MarkerProgressReader } from '../../src/progress/marker.ts';
import {
  LiveProcesses,
  TERMINATION_GRACE_MS,
  treeSignalsFor,
} from '../../src/run/process-tree.ts';
import { executeSuite } from '../../src/run/suite-executor.ts';
import { regexDetector } from '../../src/warnings/regex-detector.ts';
import { STARTED_AT } from '../builders.ts';
import { unusedContainerSessions } from '../fakes.ts';

const EXIT_CODE_HUNDRED = 100;
const GATE_NINETY = 90;
const COVERAGE_EIGHTY = 80;
const COMMAND_NOT_FOUND = 127;

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tdeck-exec-'));
  tempDirs.push(dir);
  return dir;
}

const makeContext = (
  root: string,
  readings: ProgressReading[],
  signal = new AbortController().signal,
) => {
  let ticks = 0;
  return {
    projectRoot: root,
    signal: signal,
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
    onReading: (reading: ProgressReading) => readings.push(reading),
  };
};

const PASSING_JUNIT =
  '<testsuite name="s"><testcase classname="a.test.ts" name="ok"><system-err>Warning: deprecated</system-err></testcase></testsuite>';

const LOW_COVERAGE_JSON = JSON.stringify({
  total: {
    lines: { pct: COVERAGE_EIGHTY },
    functions: { pct: COVERAGE_EIGHTY },
    statements: { pct: COVERAGE_EIGHTY },
    branches: { pct: COVERAGE_EIGHTY },
  },
  'src/app.ts': {
    lines: { pct: COVERAGE_EIGHTY },
    functions: { pct: COVERAGE_EIGHTY },
    statements: { pct: COVERAGE_EIGHTY },
    branches: { pct: COVERAGE_EIGHTY },
  },
});

function baseSuite(
  dir: string,
  overrides: Partial<ResolvedSuite>,
): ResolvedSuite {
  const resultsGlob = path.join(dir, 'reports', '*.xml');
  return {
    key: 'core',
    name: 'core',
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

function threeStepSuite(
  dir: string,
  freshReport: string,
  covReport: string,
): ResolvedSuite {
  return baseSuite(dir, {
    steps: [
      {
        role: StepRole.pre,
        command: argvCommand([process.execPath, '-e', 'process.exit(0)']),
        cwd: dir,
        env: {},
        phase: 'cleaning',
        runsAfterMainFailure: false,
        container: null,
      },
      {
        role: StepRole.main,
        command: argvCommand([
          process.execPath,
          '-e',
          `import("node:fs").then(fs => { fs.writeFileSync(${JSON.stringify(freshReport)}, ${JSON.stringify(PASSING_JUNIT)}); process.exit(${EXIT_CODE_HUNDRED}); })`,
        ]),
        cwd: dir,
        env: {},
        phase: 'building',
        runsAfterMainFailure: false,
        container: null,
      },
      {
        role: StepRole.post,
        command: argvCommand([
          process.execPath,
          '-e',
          `import("node:fs").then(fs => fs.writeFileSync(${JSON.stringify(covReport)}, ${JSON.stringify(LOW_COVERAGE_JSON)}))`,
        ]),
        cwd: dir,
        env: {},
        phase: 'coverage report',
        runsAfterMainFailure: true,
        container: null,
      },
    ],
    coverage: {
      kind: CoverageSetupKind.measure,
      adapter: istanbulSummaryAdapter,
      path: covReport,
      gates: { lines: GATE_NINETY },
    },
    warnings: [
      {
        detector: regexDetector,
        label: 'Deprecation',
        options: { pattern: 'deprecated' },
      },
    ],
    reportFiles: [path.join(path.dirname(freshReport), '*.xml'), covReport],
  });
}

test('executeSuite cleans globs, runs post-steps after main failure keeping exit code 100, emits phases, and detects warnings', async () => {
  const dir = tempDir();
  const reportsDir = path.join(dir, 'reports');
  const staleReport = path.join(reportsDir, 'stale.xml');
  const freshReport = path.join(reportsDir, 'fresh.xml');
  const covReport = path.join(dir, 'coverage.json');
  mkdirSync(reportsDir, { recursive: true });
  writeFileSync(staleReport, '<testsuite><testcase name="old"/></testsuite>');

  const suite = threeStepSuite(dir, freshReport, covReport);
  const readings: ProgressReading[] = [];
  const result = await executeSuite(suite, makeContext(dir, readings));

  expect(existsSync(staleReport)).toBe(false);
  expect(
    readings.filter((reading) => reading.kind === ProgressKind.phase),
  ).toEqual([
    { kind: ProgressKind.phase, phase: 'cleaning' },
    { kind: ProgressKind.phase, phase: 'building' },
    { kind: ProgressKind.phase, phase: 'coverage report' },
  ]);
  expect(result.execution.kind).toBe(ExecutionKind.ran);
  if (result.execution.kind === ExecutionKind.ran) {
    expect(result.execution.exitCode).toBe(EXIT_CODE_HUNDRED);
  }
  expect(result.counts.passed).toBe(1);
  expect(result.coverage.status).toBe(CoverageStatus.measured);
  expect(result.failures).toEqual([
    {
      suite: 'core',
      location: null,
      test: 'coverage below gate',
      message: ['full output in logs/core.log'],
    },
  ]);
  expect(result.warnings).toHaveLength(1);
  expect(result.warnings[0].label).toBe('Deprecation');
  expect(suiteState(result)).toBe(SuiteState.failed);
});

test('executeSuite handles missing package binary, missing coverage report warning, and non-zero synthetic failure', async () => {
  const dir = tempDir();
  const missingCov = path.join(dir, 'missing-cov.json');
  const missingBinSuite = baseSuite(dir, {
    steps: [
      {
        role: StepRole.main,
        command: packageBinaryCommand({
          packageName: 'missing-runner-pkg',
          binary: 'runner',
          args: [],
        }),
        cwd: dir,
        env: {},
        phase: 'running',
        runsAfterMainFailure: false,
        container: null,
      },
    ],
    coverage: {
      kind: CoverageSetupKind.measure,
      adapter: istanbulSummaryAdapter,
      path: missingCov,
      gates: {},
    },
  });

  const result = await executeSuite(missingBinSuite, makeContext(dir, []));
  expect(result.execution.kind).toBe(ExecutionKind.ran);
  if (result.execution.kind === ExecutionKind.ran) {
    expect(result.execution.exitCode).toBe(COMMAND_NOT_FOUND);
  }
  expect(readFileSync(missingBinSuite.logPath, 'utf8')).toContain(
    'missing-runner-pkg',
  );
  expect(result.coverage.status).toBe(CoverageStatus.noReport);
  expect(result.warnings).toEqual([
    {
      label: COVERAGE_REPORT_MISSING,
      suite: 'core',
      file: null,
      count: 1,
      detail: 'expected missing-cov.json',
    },
  ]);
  expect(result.failures[0].test).toBe('exited with code 127');
});

test('executeSuite exempts cancelled suites from coverage evaluation, missing-report warnings, and synthetic failures', async () => {
  const dir = tempDir();
  const controller = new AbortController();
  controller.abort(SuiteTermination.cancelled);
  const suite = baseSuite(dir, {
    steps: [
      {
        role: StepRole.main,
        command: argvCommand([process.execPath, '-e', 'process.exit(1)']),
        cwd: dir,
        env: {},
        phase: 'running',
        runsAfterMainFailure: false,
        container: null,
      },
    ],
    coverage: {
      kind: CoverageSetupKind.measure,
      adapter: istanbulSummaryAdapter,
      path: path.join(dir, 'never-created.json'),
      gates: { lines: GATE_NINETY },
    },
  });

  const result = await executeSuite(
    suite,
    makeContext(dir, [], controller.signal),
  );
  expect(suiteState(result)).toBe(SuiteState.cancelled);
  expect(result.warnings).toEqual([]);
  expect(result.failures).toEqual([]);
  expect(result.coverage.status).toBe(CoverageStatus.skipped);
});
