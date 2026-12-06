import path from 'node:path';
import { addSeconds, parseISO } from 'date-fns';
import { emptyCounts, type Counts } from '../src/model/counts.ts';
import { coverageNotConfigured } from '../src/model/coverage.ts';
import { failureIn, type Failure } from '../src/model/failure.ts';
import {
  ExecutionKind,
  NO_FILTERS,
  type RunEntry,
  type RunResult,
  type SuiteIdentity,
  type SuiteRan,
  type SuiteResult,
  type TimeInterval,
} from '../src/model/run.ts';
import { warningInFile, type WarningInFile } from '../src/model/warning.ts';
import type { OutputStream } from '../src/plugins/contracts.ts';

export const STARTED_AT = parseISO('2026-12-05T10:00:00Z');
export const SUITE_SECONDS = 31;
const RUN_SECONDS = 88;
const PASSED_TESTS = 3;
const FAILURE_LINE = 3;

export const ACT_LABEL = 'React act(...) not wrapped';

export const fixture = (name: string): string =>
  path.join(import.meta.dirname, 'fixtures', name);

export const FRONTEND: SuiteIdentity = {
  key: 'frontend',
  name: 'frontend',
  runner: 'Vitest',
};

export const BACKEND: SuiteIdentity = {
  key: 'backend',
  name: 'backend',
  runner: 'nextest',
};

export const E2E: SuiteIdentity = {
  key: 'e2e',
  name: 'e2e',
  runner: 'Playwright',
};

export const passedCounts = (): Counts => ({
  ...emptyCounts(),
  passed: PASSED_TESTS,
});

export const sampleFailure = (
  message: readonly string[] = ['expected true to be false'],
): Failure =>
  failureIn(FRONTEND.key, {
    location: { file: 'src/tests/sample.test.ts', line: FAILURE_LINE },
    test: 'fails on purpose',
    message: message,
  });

export const sampleWarning = (count: number): WarningInFile =>
  warningInFile(
    { label: ACT_LABEL, suite: FRONTEND.key },
    {
      file: 'src/tests/refresh.test.tsx',
      count: count,
      firstMessage:
        'An update to FilesTree inside a test was not wrapped in act(...).',
    },
  );

export const suiteInterval = (): TimeInterval => ({
  start: STARTED_AT,
  end: addSeconds(STARTED_AT, SUITE_SECONDS),
});

export const ranWith = (overrides: Partial<SuiteRan> = {}): SuiteRan => ({
  kind: ExecutionKind.ran,
  exitCode: 0,
  interval: suiteInterval(),
  logPath: '/project/test-results/logs/frontend.log',
  termination: null,
  ...overrides,
});

export const resultWith = (
  overrides: Partial<SuiteResult> = {},
): SuiteResult => ({
  counts: passedCounts(),
  failures: [],
  warnings: [],
  coverage: coverageNotConfigured,
  execution: ranWith(),
  ...overrides,
});

export const runOf = (
  entries: readonly RunEntry[],
  overrides: Partial<RunResult> = {},
): RunResult => ({
  entries: entries,
  interrupted: false,
  interval: { start: STARTED_AT, end: addSeconds(STARTED_AT, RUN_SECONDS) },
  scope: {
    selected: entries.length,
    total: entries.length,
    filters: NO_FILTERS,
  },
  bail: null,
  ...overrides,
});

export interface FakeStreamOptions {
  readonly isTTY: boolean;
  readonly columns: number;
  readonly rows: number;
}

export class FakeStream implements OutputStream {
  readonly isTTY: boolean;
  readonly columns: number;
  readonly rows: number;
  output = '';

  constructor(options: FakeStreamOptions) {
    this.isTTY = options.isTTY;
    this.columns = options.columns;
    this.rows = options.rows;
  }

  write(text: string): boolean {
    this.output += text;
    return true;
  }
}
