import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';
import { afterEach, expect, test } from 'vitest';
import { junitAdapter } from '../../src/adapters/results/junit.ts';
import {
  CoverageSetupKind,
  StepRole,
  type ResolvedConfig,
  type ResolvedSuite,
} from '../../src/config/resolved.ts';
import { BailMode } from '../../src/config/schema.ts';
import {
  ExecutionKind,
  NO_FILTERS,
  NotRunReason,
  type RunResult,
  type SuiteResult,
} from '../../src/model/run.ts';
import { SuiteState, suiteState } from '../../src/model/suite-state.ts';
import {
  argvCommand,
  StopReason,
  type Reporter,
} from '../../src/plugins/contracts.ts';
import { MarkerProgressReader } from '../../src/progress/marker.ts';
import {
  FORCE_QUIT_EXIT_CODE,
  type InterruptListener,
} from '../../src/run/interrupt.ts';
import { treeSignalsFor } from '../../src/run/process-tree.ts';
import { runSuites } from '../../src/run/scheduler.ts';
import { FakeStream, resultWith } from '../builders.ts';

const CONCURRENCY_TWO = 2;
const GRACE_MS = 50;
const STUB_WAIT_MS = 30;
const SHORT_TICK_MS = 25;
const TWO_PASSED = 2;

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tdeck-sched-'));
  tempDirs.push(dir);
  return dir;
}

interface EventRecorder {
  readonly events: string[];
  readonly reporter: Reporter;
}

function recordEvents(): EventRecorder {
  const events: string[] = [];
  const reporter: Reporter = {
    runStarted: () => {
      events.push('runStarted');
    },
    suiteStarted: (event) => {
      events.push(`start:${event.suite.key}`);
    },
    suiteProgress: (event) => {
      events.push(`progress:${event.suite.key}:${event.reading.kind}`);
    },
    suiteFinished: (event) => {
      events.push(`finish:${event.suite.key}:${suiteState(event.result)}`);
    },
    runStopping: (event) => {
      events.push(`stopping:${event.reason}:${event.cancelsRunning}`);
    },
    runFinished: (event) => {
      events.push(`runFinished:interrupted=${event.run.interrupted}`);
    },
    runAborted: () => {
      events.push('runAborted');
    },
  };
  return { events: events, reporter: reporter };
}

function stubSuite(
  dir: string,
  key: string,
  options: { readonly script?: string; readonly exclusive?: boolean } = {},
): ResolvedSuite {
  const reportFile = path.join(dir, `${key}.xml`);
  const script =
    options.script ??
    `import("node:fs").then(fs => fs.writeFileSync(${JSON.stringify(reportFile)}, '<testsuite><testcase name="ok"/></testsuite>'))`;
  return {
    key: key,
    name: key,
    runner: 'stub',
    cwd: dir,
    tags: [],
    exclusive: options.exclusive ?? false,
    steps: [
      {
        role: StepRole.main,
        command: argvCommand([process.execPath, '-e', script]),
        cwd: dir,
        env: {},
        phase: 'running',
        runsAfterMainFailure: false,
      },
    ],
    progress: new MarkerProgressReader(),
    results: { adapter: junitAdapter, path: reportFile },
    coverage: { kind: CoverageSetupKind.notConfigured },
    warnings: [],
    failureLocation: null,
    reportFiles: [reportFile],
    logPath: path.join(dir, 'logs', `${key}.log`),
  };
}

function configOf(
  dir: string,
  suites: readonly ResolvedSuite[],
  overrides: Partial<ResolvedConfig['settings']> = {},
): ResolvedConfig {
  return {
    settings: {
      title: 'sample',
      configFile: path.join(dir, 'tdeck.yml'),
      projectRoot: dir,
      outputDir: path.join(dir, 'out'),
      concurrency: CONCURRENCY_TWO,
      bail: null,
      bailMode: BailMode.cancel,
      failOnWarnings: false,
      coverage: true,
      ...overrides,
    },
    reporters: { terminal: 'plain', extras: [] },
    suites: suites,
    scope: {
      selected: suites.length,
      total: suites.length,
      filters: NO_FILTERS,
    },
  };
}

function makeInterruptHarness() {
  const listeners = new Set<InterruptListener>();
  const exitCodes: number[] = [];
  return {
    fire: () => listeners.forEach((listener) => listener()),
    exitCodes: exitCodes,
    wiring: {
      source: {
        subscribe: (listener: InterruptListener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      },
      exit: (code: number) => exitCodes.push(code),
    },
  };
}

const silentStderr = () =>
  new FakeStream({ isTTY: false, columns: 80, rows: 24 });

const brokenExtra = (base: Reporter) => ({
  name: 'broken-extra',
  reporter: {
    ...base,
    runFinished: () => Promise.reject(new Error('webhook down')),
  },
});

test('scheduler enforces concurrency limits, exclusive ordering, and isolates extra reporter failures', async () => {
  const dir = tempDir();
  const suites = [
    stubSuite(dir, 'a'),
    stubSuite(dir, 'b'),
    stubSuite(dir, 'e2e', { exclusive: true }),
    stubSuite(dir, 'c'),
  ];
  const recorder = recordEvents();
  const stderr = silentStderr();
  let runningNow = 0;
  let maxConcurrent = 0;
  let concurrentDuringExclusive = 0;

  const run = await runSuites({
    config: configOf(dir, suites, { concurrency: CONCURRENCY_TWO }),
    reporters: {
      terminal: recorder.reporter,
      extras: [brokenExtra(recorder.reporter)],
      stderr: stderr,
    },
    execute: async (suite): Promise<SuiteResult> => {
      runningNow += 1;
      maxConcurrent = Math.max(maxConcurrent, runningNow);
      if (suite.exclusive) concurrentDuringExclusive = runningNow;
      await delay(STUB_WAIT_MS);
      runningNow -= 1;
      return resultWith({
        execution: {
          kind: ExecutionKind.ran,
          exitCode: suite.key === 'a' ? 1 : 0,
          interval: { start: new Date(), end: new Date() },
          logPath: suite.logPath,
          termination: null,
        },
      });
    },
  });

  expect(maxConcurrent).toBe(CONCURRENCY_TWO);
  expect(concurrentDuringExclusive).toBe(1);
  expect(run.entries.map((entry) => suiteState(entry.result))).toEqual([
    SuiteState.failed,
    SuiteState.passed,
    SuiteState.passed,
    SuiteState.passed,
  ]);
  expect(recorder.events[0]).toBe('runStarted');
  expect(recorder.events.at(-1)).toBe('runFinished:interrupted=false');
  expect(recorder.events.indexOf('start:e2e')).toBeGreaterThan(
    recorder.events.indexOf('finish:b:passed'),
  );
  expect(recorder.events.indexOf('start:c')).toBeGreaterThan(
    recorder.events.indexOf('finish:e2e:passed'),
  );
  expect(stderr.output).toContain(
    'reporter "broken-extra" failed: webhook down',
  );
});

function slowPartialSuite(dir: string): ResolvedSuite {
  const slowReport = path.join(dir, 'slow.xml');
  const slowScript = path.join(dir, 'slow.mjs');
  writeFileSync(
    slowScript,
    [
      "import { writeFileSync } from 'node:fs';",
      `writeFileSync(${JSON.stringify(slowReport)}, '<testsuite><testcase name="one"/><testcase name="two"/></testsuite>');`,
      'setInterval(() => {}, 1000);',
    ].join('\n'),
  );
  return {
    ...stubSuite(dir, 'slow'),
    steps: [
      {
        role: StepRole.main,
        command: argvCommand([process.execPath, slowScript]),
        cwd: dir,
        env: {},
        phase: 'running',
        runsAfterMainFailure: false,
      },
    ],
  };
}

test('scheduler bail in cancel mode terminates running stub keeping partial counts and marks queued suites not run', async () => {
  const dir = tempDir();
  const fastFail = stubSuite(dir, 'fast', {
    script: `setTimeout(() => process.exit(1), ${STUB_WAIT_MS})`,
  });
  const slowRunning = slowPartialSuite(dir);
  const queued = stubSuite(dir, 'queued');
  const recorder = recordEvents();

  const run: RunResult = await runSuites({
    config: configOf(dir, [fastFail, slowRunning, queued], {
      concurrency: CONCURRENCY_TWO,
      bail: 1,
      bailMode: BailMode.cancel,
    }),
    reporters: {
      terminal: recorder.reporter,
      extras: [],
      stderr: silentStderr(),
    },
    tree: { signals: treeSignalsFor(process.platform), graceMs: GRACE_MS },
  });

  expect(run.bail).toEqual({
    triggerSuite: 'fast',
    failureCount: 1,
    cancelledCount: 1,
    notRunCount: 1,
  });
  expect(suiteState(run.entries[0].result)).toBe(SuiteState.failed);
  expect(suiteState(run.entries[1].result)).toBe(SuiteState.cancelled);
  expect(run.entries[1].result.counts.passed).toBe(TWO_PASSED);
  expect(suiteState(run.entries[2].result)).toBe(SuiteState.notRun);
  expect(recorder.events).toContain(`stopping:${StopReason.bail}:true`);
});

test('scheduler bail in wait mode lets running suites finish and skips queued suites', async () => {
  const dir = tempDir();
  const suites = [
    stubSuite(dir, 'fast', { script: 'process.exit(1)' }),
    stubSuite(dir, 'slow', {
      script: `import("node:fs").then(fs => setTimeout(() => { fs.writeFileSync(${JSON.stringify(path.join(dir, 'slow.xml'))}, '<testsuite><testcase name="ok"/></testsuite>'); }, ${STUB_WAIT_MS}))`,
    }),
    stubSuite(dir, 'queued'),
  ];
  const recorder = recordEvents();

  const run = await runSuites({
    config: configOf(dir, suites, {
      concurrency: CONCURRENCY_TWO,
      bail: 1,
      bailMode: BailMode.wait,
    }),
    reporters: {
      terminal: recorder.reporter,
      extras: [],
      stderr: new FakeStream({ isTTY: false, columns: 80, rows: 24 }),
    },
  });

  expect(run.bail).toEqual({
    triggerSuite: 'fast',
    failureCount: 1,
    cancelledCount: 0,
    notRunCount: 1,
  });
  expect(suiteState(run.entries[1].result)).toBe(SuiteState.passed);
  expect(suiteState(run.entries[2].result)).toBe(SuiteState.notRun);
  expect(recorder.events).toContain(`stopping:${StopReason.bail}:false`);
});

test('scheduler handles first SIGINT gracefully and emits runFinished with interrupted verdict', async () => {
  const dir = tempDir();
  const harness = makeInterruptHarness();
  const recorder = recordEvents();
  const runPromise = runSuites({
    config: configOf(
      dir,
      [
        stubSuite(dir, 'hanging', { script: 'setInterval(() => {}, 1000)' }),
        stubSuite(dir, 'later'),
      ],
      { concurrency: 1 },
    ),
    reporters: {
      terminal: recorder.reporter,
      extras: [],
      stderr: silentStderr(),
    },
    interrupts: harness.wiring,
  });
  await delay(SHORT_TICK_MS);
  harness.fire();
  const run = await runPromise;
  expect(run.interrupted).toBe(true);
  expect(suiteState(run.entries[0].result)).toBe(SuiteState.interrupted);
  expect(run.entries[1].result.execution).toEqual({
    kind: ExecutionKind.notRun,
    reason: NotRunReason.interrupt,
  });
  expect(recorder.events).toContain('runFinished:interrupted=true');
});

test('scheduler handles second SIGINT by force-quitting with 130 and emitting runAborted without runFinished', async () => {
  const dir = tempDir();
  const harness = makeInterruptHarness();
  const recorder = recordEvents();
  const runPromise = runSuites({
    config: configOf(
      dir,
      [stubSuite(dir, 'stuck', { script: 'setInterval(() => {}, 1000)' })],
      { concurrency: 1 },
    ),
    reporters: {
      terminal: recorder.reporter,
      extras: [],
      stderr: silentStderr(),
    },
    interrupts: harness.wiring,
  });
  await delay(SHORT_TICK_MS);
  harness.fire();
  harness.fire();
  await runPromise;
  expect(harness.exitCodes).toEqual([FORCE_QUIT_EXIT_CODE]);
  expect(recorder.events).toContain('runAborted');
  expect(recorder.events.some((event) => event.startsWith('runFinished'))).toBe(
    false,
  );
});
