import { addSeconds } from 'date-fns';
import { emptyCounts } from '../../src/model/counts.ts';
import { coverageNotConfigured } from '../../src/model/coverage.ts';
import {
  countReading,
  percentReading,
  phaseReading,
} from '../../src/model/progress.ts';
import {
  ExecutionKind,
  SuiteTermination,
  type SuiteIdentity,
  type SuiteResult,
} from '../../src/model/run.ts';
import { StopReason } from '../../src/plugins/contracts.ts';
import { PanelState } from '../../src/reporters/view/panel.ts';
import { STARTED_AT } from '../builders.ts';

export const PROJECT_ROOT = '/project';
export const OUTPUT_DIR = '/project/test-results';
export const LOGS_DIR = 'test-results/logs/';
export const PANEL_COLS_72 = 73;
export const PANEL_COLS_40 = 41;
export const PANEL_ROWS_13 = 13;

const SECONDS_3 = 3;
const SECONDS_6 = 6;
const SECONDS_9 = 9;
const SECONDS_12 = 12;
const SECONDS_18 = 18;
const SECONDS_22 = 22;
const SECONDS_31 = 31;
const SECONDS_40 = 40;
const SECONDS_48 = 48;
const SECONDS_62 = 62;

const PASSED_212 = 212;
const PASSED_41 = 41;
const FAILED_3 = 3;
const PASSED_88 = 88;
const PASSED_57 = 57;
const PROGRESS_120 = 120;
const PROGRESS_240 = 240;
const PERCENT_37 = 37;

export const suiteOf = (key: string, runner: string): SuiteIdentity => ({
  key: key,
  name: key,
  runner: runner,
});

export const ranExecution = (
  key: string,
  seconds: number,
  options: { exitCode?: number; termination?: SuiteTermination | null } = {},
) => ({
  kind: ExecutionKind.ran,
  exitCode: options.exitCode ?? 0,
  interval: { start: STARTED_AT, end: addSeconds(STARTED_AT, seconds) },
  logPath: `${OUTPUT_DIR}/logs/${key}.log`,
  termination: options.termination ?? null,
});

const passedResult = (
  key: string,
  passed: number,
  seconds: number,
): SuiteResult => ({
  counts: { ...emptyCounts(), passed: passed },
  failures: [],
  warnings: [],
  coverage: coverageNotConfigured,
  execution: ranExecution(key, seconds),
});

export function parallelLiveState(): { state: PanelState; now: Date } {
  const suites = [
    suiteOf('unit-1', 'Vitest'),
    suiteOf('unit-2', 'Vitest'),
    suiteOf('unit-3', 'Jest'),
    suiteOf('core', 'nextest'),
    suiteOf('api', 'pytest'),
    suiteOf('worker', 'gotestsum'),
    suiteOf('billing', 'PHPUnit'),
    suiteOf('docs', 'Vitest'),
    suiteOf('e2e-1', 'Playwright'),
    suiteOf('e2e-2', 'Playwright'),
  ];
  const now = addSeconds(STARTED_AT, SECONDS_62);
  let state = PanelState.start(suites, STARTED_AT);
  state = state.suiteFinished(
    suites[0],
    passedResult('unit-1', PASSED_57, SECONDS_12),
  );
  state = state.suiteFinished(
    suites[1],
    passedResult('unit-2', PASSED_57, SECONDS_12),
  );
  state = state.suiteFinished(
    suites[2],
    passedResult('unit-3', PASSED_57, SECONDS_12),
  );
  state = state
    .suiteStarted(suites[3], addSeconds(now, -SECONDS_12))
    .suiteProgress(
      suites[3],
      countReading({ done: PROGRESS_120, total: PROGRESS_240 }),
    );
  state = state
    .suiteStarted(suites[4], addSeconds(now, -SECONDS_9))
    .suiteProgress(suites[4], percentReading({ percent: PERCENT_37 }));
  state = state
    .suiteStarted(suites[5], addSeconds(now, -SECONDS_6))
    .suiteProgress(suites[5], phaseReading('building'));
  state = state.suiteFinished(suites[6], {
    counts: { ...emptyCounts(), passed: PASSED_41, failed: FAILED_3 },
    failures: [],
    warnings: [],
    coverage: coverageNotConfigured,
    execution: ranExecution('billing', SECONDS_40, { exitCode: 1 }),
  });
  state = state.suiteFinished(suites[7], {
    counts: emptyCounts(),
    failures: [],
    warnings: [],
    coverage: coverageNotConfigured,
    execution: ranExecution('docs', SECONDS_3),
  });
  return { state: state, now: now };
}

export function bailStoppingState(): { state: PanelState; now: Date } {
  const suites = [
    suiteOf('frontend', 'Vitest'),
    suiteOf('billing', 'PHPUnit'),
    suiteOf('core', 'nextest'),
    suiteOf('api', 'pytest'),
    suiteOf('e2e', 'Playwright'),
  ];
  const now = addSeconds(STARTED_AT, SECONDS_48);
  let state = PanelState.start(suites, STARTED_AT);
  state = state.suiteFinished(
    suites[0],
    passedResult('frontend', PASSED_212, SECONDS_31),
  );
  state = state.suiteFinished(suites[1], {
    counts: { ...emptyCounts(), passed: PASSED_41, failed: FAILED_3 },
    failures: [],
    warnings: [],
    coverage: coverageNotConfigured,
    execution: ranExecution('billing', SECONDS_40, { exitCode: 1 }),
  });
  state = state.suiteFinished(suites[2], {
    counts: { ...emptyCounts(), passed: PASSED_88 },
    failures: [],
    warnings: [],
    coverage: coverageNotConfigured,
    execution: ranExecution('core', SECONDS_22, {
      termination: SuiteTermination.cancelled,
    }),
  });
  state = state.suiteStarted(suites[3], addSeconds(now, -SECONDS_18));
  state = state.stopping(StopReason.bail, true);
  return { state: state, now: now };
}
