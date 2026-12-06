import type { RunResult } from './run.ts';
import { SuiteState, suiteState } from './suite-state.ts';

export const VerdictStyle = {
  red: 'red',
  yellow: 'yellow',
  green: 'green',
} as const;

export type VerdictStyle = (typeof VerdictStyle)[keyof typeof VerdictStyle];

export interface Verdict {
  readonly label: string;
  readonly style: VerdictStyle;
  readonly exitCode: number;
}

const INTERRUPTED_EXIT_CODE = 130;
const FAILED_EXIT_CODE = 1;
const PASSED_EXIT_CODE = 0;

export const VERDICTS = {
  interrupted: {
    label: 'INTERRUPTED',
    style: VerdictStyle.yellow,
    exitCode: INTERRUPTED_EXIT_CODE,
  },
  failed: {
    label: 'FAILED',
    style: VerdictStyle.red,
    exitCode: FAILED_EXIT_CODE,
  },
  failedOnWarnings: {
    label: 'FAILED ON WARNINGS',
    style: VerdictStyle.red,
    exitCode: FAILED_EXIT_CODE,
  },
  passedWithWarnings: {
    label: 'PASSED WITH WARNINGS',
    style: VerdictStyle.yellow,
    exitCode: PASSED_EXIT_CODE,
  },
  passed: {
    label: 'PASSED',
    style: VerdictStyle.green,
    exitCode: PASSED_EXIT_CODE,
  },
} as const satisfies Record<string, Verdict>;

const warningsVerdict = (failOnWarnings: boolean): Verdict =>
  failOnWarnings ? VERDICTS.failedOnWarnings : VERDICTS.passedWithWarnings;

export function verdictOf(run: RunResult, failOnWarnings: boolean): Verdict {
  if (run.interrupted) return VERDICTS.interrupted;
  const states = run.entries.map((entry) => suiteState(entry.result));
  if (states.includes(SuiteState.failed)) return VERDICTS.failed;
  if (states.includes(SuiteState.warned)) {
    return warningsVerdict(failOnWarnings);
  }
  return VERDICTS.passed;
}
