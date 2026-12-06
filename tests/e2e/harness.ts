import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';
import { Ajv, type AnySchemaObject } from 'ajv';
import { stringify } from 'yaml';
import { main } from '../../src/cli/main.ts';
import type { JsonReport } from '../../src/reporters/report-schema.ts';
import { REPORT_FILE_NAME } from '../../src/reporters/json-report.ts';
import type {
  InterruptListener,
  SignalSource,
} from '../../src/run/interrupt.ts';
import { FakeStream } from '../builders.ts';

export const STUB_RUNNER = path.join(
  import.meta.dirname,
  'stubs',
  'runner.mjs',
);
export const INVALID_CONFIG = path.join(
  import.meta.dirname,
  'configs',
  'invalid.yml',
);
export const CRASHING_PLUGIN = path.join(
  import.meta.dirname,
  'configs',
  'crashing-reporter.ts',
);

const REPORT_SCHEMA_FILE = path.join(
  import.meta.dirname,
  '..',
  '..',
  'schema',
  'report.json',
);
const DEFAULT_COLUMNS = 80;
const DEFAULT_ROWS = 24;
const POLL_INTERVAL_MS = 20;
const MAX_WAIT_ATTEMPTS = 150;

export const PASSING_XML =
  '<testsuite name="ok"><testcase name="works" file="src/app.test.ts"/></testsuite>';
export const FAILING_XML = [
  '<testsuite name="bad">',
  '  <testcase name="breaks" file="src/app.test.ts">',
  '    <failure message="boom">AssertionError: expected 1 to be 2\n    at src/app.test.ts:12:5</failure>',
  '  </testcase>',
  '</testsuite>',
].join('\n');
export const WARNING_XML = [
  '<testsuite name="warn">',
  '  <testcase name="renders" file="src/view.test.tsx">',
  '    <system-err>Warning: An update was not wrapped in act(...).</system-err>',
  '  </testcase>',
  '</testsuite>',
].join('\n');
export const PARTIAL_XML =
  '<testsuite name="partial"><testcase name="one"/><testcase name="two"/></testsuite>';

export const stubCommand = (args: readonly string[]): string[] => [
  process.execPath,
  STUB_RUNNER,
  ...args,
];

export class TempProjects {
  readonly #dirs: string[] = [];

  create(config?: Record<string, unknown>): string {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'tdeck-e2e-'));
    this.#dirs.push(dir);
    if (config !== undefined) {
      writeFileSync(path.join(dir, 'tdeck.yml'), stringify(config));
    }
    return dir;
  }

  cleanup(): void {
    while (this.#dirs.length > 0) {
      const dir = this.#dirs.pop();
      if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
    }
  }
}

export interface SignalController {
  readonly source: SignalSource;
  readonly exitCodes: number[];
  readonly exit: (code: number) => void;
  fire(): void;
}

export function createSignalController(): SignalController {
  const listeners = new Set<InterruptListener>();
  const exitCodes: number[] = [];
  return {
    source: {
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    },
    exitCodes: exitCodes,
    exit: (code) => {
      exitCodes.push(code);
    },
    fire: () => {
      listeners.forEach((listener) => listener());
    },
  };
}

export interface CliRunInput {
  readonly cwd: string;
  readonly argv?: readonly string[];
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly signals?: SignalController;
}

export interface CliRunOutput {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCalls: readonly number[];
}

export async function runCli(input: CliRunInput): Promise<CliRunOutput> {
  const stdout = new FakeStream({
    isTTY: false,
    columns: DEFAULT_COLUMNS,
    rows: DEFAULT_ROWS,
  });
  const stderr = new FakeStream({
    isTTY: false,
    columns: DEFAULT_COLUMNS,
    rows: DEFAULT_ROWS,
  });
  const signals = input.signals ?? createSignalController();
  const exitCode = await main({
    argv: input.argv ?? [],
    env: input.env ?? {},
    stdout: stdout,
    stderr: stderr,
    cwd: input.cwd,
    signalSource: signals.source,
    exit: signals.exit,
  });
  return {
    exitCode: exitCode,
    stdout: stdout.output,
    stderr: stderr.output,
    exitCalls: signals.exitCodes,
  };
}

const readSchema = (file: string): AnySchemaObject =>
  JSON.parse(readFileSync(file, 'utf8'));

export function readValidReport(projectDir: string): JsonReport {
  const file = path.join(projectDir, 'test-results', REPORT_FILE_NAME);
  const report = JSON.parse(readFileSync(file, 'utf8'));
  const ajv = new Ajv({ strict: false });
  const validate = ajv.compile(readSchema(REPORT_SCHEMA_FILE));
  if (!validate(report)) {
    throw new Error(`invalid report: ${JSON.stringify(validate.errors)}`);
  }
  return report;
}

export function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function readTrimmedOrNull(file: string): string | null {
  try {
    const content = readFileSync(file, 'utf8').trim();
    return content.length > 0 ? content : null;
  } catch {
    return null;
  }
}

export async function waitForFile(file: string): Promise<string> {
  for (let attempt = 0; attempt < MAX_WAIT_ATTEMPTS; attempt += 1) {
    const content = readTrimmedOrNull(file);
    if (content !== null) return content;
    await delay(POLL_INTERVAL_MS);
  }
  throw new Error(`timed out waiting for ${file}`);
}

export async function waitUntilExited(pid: number): Promise<boolean> {
  for (let attempt = 0; attempt < MAX_WAIT_ATTEMPTS; attempt += 1) {
    if (!isProcessAlive(pid)) return true;
    await delay(POLL_INTERVAL_MS);
  }
  return !isProcessAlive(pid);
}
