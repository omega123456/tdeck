import { addSeconds } from 'date-fns';
import { emptyCounts } from '../../src/model/counts.ts';
import {
  coverageNoReport,
  coverageNotConfigured,
  coverageSkipped,
  CoverageStatus,
  gatedMetric,
  ungatedMetric,
  type MeasuredCoverage,
} from '../../src/model/coverage.ts';
import { failureIn } from '../../src/model/failure.ts';
import {
  NO_FILTERS,
  NotRunReason,
  notRunResult,
  SuiteTermination,
  type RunEntry,
  type RunResult,
} from '../../src/model/run.ts';
import {
  coverageReportMissing,
  warningInFile,
} from '../../src/model/warning.ts';
import { ACT_LABEL, STARTED_AT } from '../builders.ts';
import { ranExecution, suiteOf } from './wireframe-panels.ts';

export {
  bailStoppingState,
  LOGS_DIR,
  OUTPUT_DIR,
  PANEL_COLS_40,
  PANEL_COLS_72,
  PANEL_ROWS_13,
  parallelLiveState,
  PROJECT_ROOT,
} from './wireframe-panels.ts';

const SECONDS_12 = 12;
const SECONDS_17 = 17;
const SECONDS_18 = 18;
const SECONDS_29 = 29;
const SECONDS_30 = 30;
const SECONDS_31 = 31;
const SECONDS_40 = 40;
const SECONDS_44 = 44;
const SECONDS_45 = 45;
const SECONDS_63 = 63;
const SECONDS_72 = 72;
const SECONDS_91 = 91;
const SECONDS_109 = 109;

const PASSED_212 = 212;
const PASSED_240 = 240;
const PASSED_41 = 41;
const FAILED_3 = 3;
const PASSED_57 = 57;
const PASSED_37 = 37;
const SKIPPED_2 = 2;
const TOTAL_SUITES_10 = 10;
const SELECTED_SUITES_5 = 5;
const TWO_FAILURES = 2;
const WARNING_COUNT_2 = 2;

const LINE_48 = 48;
const LINE_73 = 73;
const LINE_121 = 121;

const GATE_90 = 90;
const GATE_80 = 80;
const GATE_70 = 70;
const PCT_92_1 = 92.1;
const PCT_90_4 = 90.4;
const PCT_91_8 = 91.8;
const PCT_91_3 = 91.3;
const PCT_86_2 = 86.2;
const PCT_81_0 = 81.0;
const PCT_88_0 = 88.0;
const PCT_72_4 = 72.4;
const PCT_61_5 = 61.5;
const PCT_78_0 = 78.0;
const PCT_64_2 = 64.2;
const PCT_84_3 = 84.3;
const PCT_71_0 = 71.0;

const actWarnings = () => [
  warningInFile(
    { label: ACT_LABEL, suite: 'frontend' },
    {
      file: 'src/tests/refresh.test.tsx',
      count: WARNING_COUNT_2,
      firstMessage:
        'An update to FilesTree inside a test was not wrapped in act(...).',
    },
  ),
  warningInFile(
    { label: ACT_LABEL, suite: 'frontend' },
    {
      file: 'src/tests/files.test.tsx',
      count: 1,
      firstMessage: 'Second warning message.',
    },
  ),
];

const frontendCoverage: MeasuredCoverage = {
  status: CoverageStatus.measured,
  metrics: [
    gatedMetric('lines', PCT_92_1, GATE_90),
    gatedMetric('functions', PCT_90_4, GATE_90),
    gatedMetric('statements', PCT_91_8, GATE_90),
  ],
  filesBelowGate: [],
};

const coreCoverage: MeasuredCoverage = {
  status: CoverageStatus.measured,
  metrics: [
    gatedMetric('lines', PCT_91_3, GATE_90),
    gatedMetric('functions', PCT_86_2, GATE_90),
    gatedMetric('regions', PCT_81_0, GATE_80),
  ],
  filesBelowGate: [
    {
      file: 'src/sync/remote.rs',
      metric: gatedMetric('functions', PCT_61_5, GATE_90),
    },
    {
      file: 'src/blob/protocol.rs',
      metric: gatedMetric('functions', PCT_78_0, GATE_90),
    },
  ],
};

const billingCoverage: MeasuredCoverage = {
  status: CoverageStatus.measured,
  metrics: [
    gatedMetric('lines', PCT_88_0, GATE_90),
    gatedMetric('branches', PCT_72_4, GATE_70),
  ],
  filesBelowGate: [
    {
      file: 'src/Invoice/Tax/ReducedRateCalculator.php',
      metric: gatedMetric('lines', PCT_64_2, GATE_90),
    },
  ],
};

const billingFailedEntry = (): RunEntry => ({
  suite: suiteOf('billing', 'PHPUnit'),
  result: {
    counts: { ...emptyCounts(), passed: PASSED_41, failed: FAILED_3 },
    failures: [
      failureIn('billing', {
        location: { file: 'tests/Unit/InvoiceTest.php', line: LINE_48 },
        test: 'it applies the reduced VAT rate',
        message: [
          'Failed asserting that 19.0 is identical to 7.0.',
          '--- Expected',
          '+++ Actual',
          '-19.0',
          '+7.0',
        ],
      }),
      failureIn('billing', {
        location: { file: 'tests/Unit/InvoiceTest.php', line: LINE_73 },
        test: 'it rounds totals to two decimals',
        message: ['Failed asserting that 10.004 matches expected 10.0.'],
      }),
      failureIn('billing', {
        location: { file: 'tests/Feature/CheckoutTest.php', line: LINE_121 },
        test: 'it rejects an expired card',
        message: ['Expected response status code [422] but received 500.'],
      }),
    ],
    warnings: [
      warningInFile(
        { label: 'DeprecationWarning', suite: 'billing' },
        {
          file: 'tests/Unit/LegacyRateTest.php',
          count: 1,
          firstMessage: 'Rate::legacy() is deprecated, use Rate::of() instead.',
        },
      ),
    ],
    coverage: billingCoverage,
    execution: ranExecution('billing', SECONDS_40, { exitCode: 1 }),
  },
});

const coreFailedEntry = (): RunEntry => ({
  suite: suiteOf('core', 'nextest'),
  result: {
    counts: { ...emptyCounts(), passed: PASSED_240 },
    failures: [
      failureIn('core', {
        location: null,
        test: 'coverage below gate',
        message: ['full output in test-results/logs/core.log'],
      }),
    ],
    warnings: [],
    coverage: coreCoverage,
    execution: ranExecution('core', SECONDS_44),
  },
});

export function failedSummaryRun(): RunResult {
  return {
    entries: [
      {
        suite: suiteOf('frontend', 'Vitest'),
        result: {
          counts: { ...emptyCounts(), passed: PASSED_212 },
          failures: [],
          warnings: actWarnings(),
          coverage: frontendCoverage,
          execution: ranExecution('frontend', SECONDS_31),
        },
      },
      coreFailedEntry(),
      billingFailedEntry(),
      {
        suite: suiteOf('api', 'pytest'),
        result: {
          counts: { ...emptyCounts(), passed: PASSED_57 },
          failures: [],
          warnings: [],
          coverage: coverageSkipped,
          execution: ranExecution('api', SECONDS_18, {
            termination: SuiteTermination.cancelled,
          }),
        },
      },
      {
        suite: suiteOf('e2e', 'Playwright'),
        result: notRunResult(NotRunReason.bail),
      },
    ],
    interval: { start: STARTED_AT, end: addSeconds(STARTED_AT, SECONDS_72) },
    interrupted: false,
    scope: {
      selected: SELECTED_SUITES_5,
      total: TOTAL_SUITES_10,
      filters: { suites: [], tags: [], excludeTags: ['slow'] },
    },
    bail: {
      triggerSuite: 'billing',
      failureCount: TWO_FAILURES,
      cancelledCount: 1,
      notRunCount: 1,
    },
  };
}

export function passedWithWarningsRun(): RunResult {
  return {
    entries: [
      {
        suite: suiteOf('frontend', 'Vitest'),
        result: {
          counts: { ...emptyCounts(), passed: PASSED_212 },
          failures: [],
          warnings: actWarnings(),
          coverage: coverageSkipped,
          execution: ranExecution('frontend', SECONDS_29),
        },
      },
      {
        suite: suiteOf('core', 'nextest'),
        result: {
          counts: { ...emptyCounts(), passed: PASSED_240 },
          failures: [],
          warnings: [],
          coverage: coverageSkipped,
          execution: ranExecution('core', SECONDS_17),
        },
      },
      {
        suite: suiteOf('e2e', 'Playwright'),
        result: {
          counts: {
            passed: PASSED_37,
            failed: 0,
            flaky: 1,
            skipped: SKIPPED_2,
          },
          failures: [],
          warnings: [],
          coverage: coverageNotConfigured,
          execution: ranExecution('e2e', SECONDS_63),
        },
      },
    ],
    interval: { start: STARTED_AT, end: addSeconds(STARTED_AT, SECONDS_109) },
    interrupted: false,
    scope: { selected: FAILED_3, total: FAILED_3, filters: NO_FILTERS },
    bail: null,
  };
}

export function failedOnWarningsRun(): RunResult {
  return {
    entries: [
      {
        suite: suiteOf('frontend', 'Vitest'),
        result: {
          counts: { ...emptyCounts(), passed: PASSED_212 },
          failures: [],
          warnings: [],
          coverage: frontendCoverage,
          execution: ranExecution('frontend', SECONDS_30),
        },
      },
      {
        suite: suiteOf('core', 'nextest'),
        result: {
          counts: { ...emptyCounts(), passed: PASSED_240 },
          failures: [],
          warnings: [
            coverageReportMissing({
              suite: 'core',
              expectedPath: 'test-results/core-coverage.json',
            }),
          ],
          coverage: coverageNoReport,
          execution: ranExecution('core', SECONDS_45),
        },
      },
      {
        suite: suiteOf('api', 'pytest'),
        result: {
          counts: { ...emptyCounts(), passed: PASSED_57 },
          failures: [],
          warnings: [],
          coverage: {
            status: CoverageStatus.measured,
            metrics: [
              ungatedMetric('lines', PCT_84_3),
              ungatedMetric('branches', PCT_71_0),
            ],
            filesBelowGate: [],
          },
          execution: ranExecution('api', SECONDS_12),
        },
      },
    ],
    interval: { start: STARTED_AT, end: addSeconds(STARTED_AT, SECONDS_91) },
    interrupted: false,
    scope: { selected: FAILED_3, total: FAILED_3, filters: NO_FILTERS },
    bail: null,
  };
}
