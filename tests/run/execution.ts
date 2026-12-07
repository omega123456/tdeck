import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { addSeconds } from 'date-fns';
import { onTestFinished } from 'vitest';
import { junitAdapter } from '../../src/adapters/results/junit.ts';
import {
  CoverageSetupKind,
  StepRole,
  type ResolvedSuite,
  type SuiteStep,
} from '../../src/config/resolved.ts';
import { ContainerSessions } from '../../src/containers/sessions.ts';
import type { ProgressReading } from '../../src/model/progress.ts';
import { argvCommand } from '../../src/plugins/contracts.ts';
import { RUNNER_REPORTERS_DIR } from '../../src/presets/shared.ts';
import { MarkerProgressReader } from '../../src/progress/marker.ts';
import {
  LiveProcesses,
  TERMINATION_GRACE_MS,
  treeSignalsFor,
} from '../../src/run/process-tree.ts';
import type { ExecutionContext } from '../../src/run/suite-executor.ts';
import { STARTED_AT } from '../builders.ts';

export const REPORT_FILE = 'reports/out.xml';

export function executionDir(): string {
  const dir = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'tdeck-run-')));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export interface ContextOptions {
  readonly signal?: AbortSignal;
  readonly readings?: ProgressReading[];
}

export function executionContext(
  root: string,
  options: ContextOptions = {},
): ExecutionContext {
  let ticks = 0;
  const readings = options.readings ?? [];
  return {
    projectRoot: root,
    signal: options.signal ?? new AbortController().signal,
    processes: new LiveProcesses(),
    tree: {
      signals: treeSignalsFor(process.platform),
      graceMs: TERMINATION_GRACE_MS,
    },
    platform: process.platform,
    containers: new ContainerSessions({
      projectRoot: root,
      outputDir: path.join(root, 'test-results'),
      reportersDir: RUNNER_REPORTERS_DIR,
      hostUser: null,
      capture: () => Promise.reject(new Error('no discovery in tests')),
    }),
    now: () => {
      ticks += 1;
      return addSeconds(STARTED_AT, ticks);
    },
    onReading: (reading) => {
      readings.push(reading);
    },
  };
}

export interface NodeStepSpec {
  readonly role: StepRole;
  readonly script: string;
}

export const nodeStep = (dir: string, spec: NodeStepSpec): SuiteStep => ({
  role: spec.role,
  command: argvCommand([process.execPath, '-e', spec.script]),
  cwd: dir,
  env: {},
  phase: spec.role === StepRole.after ? 'cleaning up' : 'running',
  runsAfterMainFailure: spec.role === StepRole.after,
  container: null,
});

export function suiteIn(
  dir: string,
  overrides: Partial<ResolvedSuite>,
): ResolvedSuite {
  const results = path.join(dir, REPORT_FILE);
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
    results: { adapter: junitAdapter, path: results },
    coverage: { kind: CoverageSetupKind.notConfigured },
    warnings: [],
    failureLocation: null,
    reportFiles: [results],
    logPath: path.join(dir, 'logs', 'core.log'),
    ...overrides,
  };
}

export const appendLine = (file: string, line: string): string =>
  `import("node:fs").then(fs => fs.appendFileSync(${JSON.stringify(file)}, ${JSON.stringify(`${line}\n`)}))`;
