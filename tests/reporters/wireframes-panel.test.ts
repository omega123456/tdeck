import { addSeconds } from 'date-fns';
import { expect, test } from 'vitest';
import { emptyCounts } from '../../src/model/counts.ts';
import { coverageNotConfigured } from '../../src/model/coverage.ts';
import { countReading } from '../../src/model/progress.ts';
import {
  ExecutionKind,
  NotRunReason,
  notRunResult,
  SuiteTermination,
  type SuiteIdentity,
} from '../../src/model/run.ts';
import { Charset, StopReason } from '../../src/plugins/contracts.ts';
import { panelWidthFor } from '../../src/reporters/view/columns.ts';
import {
  plainPainter,
  renderStyledLine,
} from '../../src/reporters/view/format.ts';
import { glyphsFor } from '../../src/reporters/view/glyphs.ts';
import { PanelState, renderPanel } from '../../src/reporters/view/panel.ts';
import { STARTED_AT } from '../builders.ts';
import {
  bailStoppingState,
  LOGS_DIR,
  PANEL_COLS_40,
  PANEL_COLS_72,
  PANEL_ROWS_13,
  parallelLiveState,
} from './wireframe-data.ts';

const COLS_50 = 51;
const ROWS_16 = 16;
const ROWS_10 = 10;
const ROWS_6 = 6;
const ROWS_4 = 4;
const CHROME_ONLY_LINES = 4;
const ONE_BODY_TOTAL_LINES = 5;
const TWELVE_SUITES = 12;
const TEN_SECONDS = 10;
const FIVE_DONE = 5;
const TEN_TOTAL = 10;

function drawText(
  state: PanelState,
  now: Date,
  options: { columns: number; rows: number; charset: Charset },
): string[] {
  const glyphs = glyphsFor(options.charset);
  const width = panelWidthFor(options.columns);
  return renderPanel(state, {
    title: 'myapp',
    logsDir: LOGS_DIR,
    size: { columns: options.columns, rows: options.rows },
    glyphs: glyphs,
    now: now,
  }).map((line) =>
    renderStyledLine(line, plainPainter, {
      width: width,
      ellipsis: glyphs.ellipsis,
    }),
  );
}

test('parallel live panel matches wireframe exactly in Unicode and ASCII', () => {
  const { state, now } = parallelLiveState();
  expect(
    drawText(state, now, {
      columns: PANEL_COLS_72,
      rows: PANEL_ROWS_13,
      charset: Charset.unicode,
    }),
  ).toEqual([
    'myapp                                                    running  1m 02s',
    '────────────────────────────────────────────────────────────────────────',
    '  ⠋ core     nextest    ████████░░░░░░░░  50%  120/240               12s',
    '  ⠋ api      pytest     █████░░░░░░░░░░░  37%                         9s',
    '  ⠋ worker   gotestsum  building                                      6s',
    '  ✖ billing  PHPUnit    41 passed  3 failed                          40s',
    '  ▲ docs     Vitest     no tests run                                  3s',
    '  ✔ 3 passed',
    '  · 2 queued',
    '────────────────────────────────────────────────────────────────────────',
    '  failed 1   warnings 1   running 3   logs test-results/logs/',
  ]);

  expect(
    drawText(state, now, {
      columns: PANEL_COLS_72,
      rows: PANEL_ROWS_13,
      charset: Charset.ascii,
    }),
  ).toEqual([
    'myapp                                                    running  1m 02s',
    '------------------------------------------------------------------------',
    '  | core     nextest    ########--------  50%  120/240               12s',
    '  | api      pytest     #####-----------  37%                         9s',
    '  | worker   gotestsum  building                                      6s',
    '  x billing  PHPUnit    41 passed  3 failed                          40s',
    '  ! docs     Vitest     no tests run                                  3s',
    '  + 3 passed',
    '  . 2 queued',
    '------------------------------------------------------------------------',
    '  failed 1   warnings 1   running 3   logs test-results/logs/',
  ]);
});

test('bail stopping live panel matches wireframe exactly in Unicode and ASCII', () => {
  const { state, now } = bailStoppingState();
  expect(
    drawText(state, now, {
      columns: PANEL_COLS_72,
      rows: PANEL_ROWS_13,
      charset: Charset.unicode,
    }),
  ).toEqual([
    'myapp                                                      stopping  48s',
    '────────────────────────────────────────────────────────────────────────',
    '  ✔ frontend  Vitest      212 passed                                 31s',
    '  ✖ billing   PHPUnit     41 passed  3 failed                        40s',
    '  ⊘ core      nextest     cancelled  88 passed                       22s',
    '  ⠋ api       pytest      stopping                                   18s',
    '  − e2e       Playwright  not run  stopped by bail',
    '────────────────────────────────────────────────────────────────────────',
    '  failed 1   running 1   logs test-results/logs/',
    '  Press Ctrl-C to force quit',
  ]);

  expect(
    drawText(state, now, {
      columns: PANEL_COLS_72,
      rows: PANEL_ROWS_13,
      charset: Charset.ascii,
    }),
  ).toEqual([
    'myapp                                                      stopping  48s',
    '------------------------------------------------------------------------',
    '  + frontend  Vitest      212 passed                                 31s',
    '  x billing   PHPUnit     41 passed  3 failed                        40s',
    '  / core      nextest     cancelled  88 passed                       22s',
    '  | api       pytest      stopping                                   18s',
    '  - e2e       Playwright  not run  stopped by bail',
    '------------------------------------------------------------------------',
    '  failed 1   running 1   logs test-results/logs/',
    '  Press Ctrl-C to force quit',
  ]);
});

test('narrow 40-column live panel drops runner, bar, count, and logs path exactly as wireframe', () => {
  const { state, now } = parallelLiveState();
  expect(
    drawText(state, now, {
      columns: PANEL_COLS_40,
      rows: PANEL_ROWS_13,
      charset: Charset.unicode,
    }),
  ).toEqual([
    'myapp                    running  1m 02s',
    '────────────────────────────────────────',
    '  ⠋ core     50%                     12s',
    '  ⠋ api      37%                      9s',
    '  ⠋ worker   building                 6s',
    '  ✖ billing  41 passed  3 failed     40s',
    '  ▲ docs     no tests run             3s',
    '  ✔ 3 passed',
    '  · 2 queued',
    '────────────────────────────────────────',
    '  failed 1   warnings 1   running 3',
  ]);
});

const twelveSuites = (): SuiteIdentity[] =>
  Array.from({ length: TWELVE_SUITES }, (_item, index) => ({
    key: `s${index}`,
    name: `suite-${index}`,
    runner: 'Vitest',
  }));

const failedOrInterrupted = (
  now: Date,
  termination: SuiteTermination | null,
) => ({
  counts: emptyCounts(),
  failures: [],
  warnings: [],
  coverage: coverageNotConfigured,
  execution: {
    kind: ExecutionKind.ran,
    exitCode: 1,
    interval: { start: STARTED_AT, end: now },
    logPath: '/project/test-results/logs/s.log',
    termination: termination,
  },
});

test('height budget caps running rows at 8 with overflow notice', () => {
  const suites = twelveSuites();
  const now = addSeconds(STARTED_AT, TEN_SECONDS);
  let state = PanelState.start(suites, STARTED_AT);
  for (const item of suites.slice(0, TEN_TOTAL)) {
    state = state.suiteStarted(item, STARTED_AT);
  }
  const capped = drawText(state, now, {
    columns: PANEL_COLS_72,
    rows: ROWS_16,
    charset: Charset.unicode,
  });
  expect(capped.some((line) => line.includes('… and 2 more running'))).toBe(
    true,
  );
});

test('height budget collapses not-run, shows +N more problems, interrupted row, and Ctrl-C hint', () => {
  const suites = twelveSuites();
  const now = addSeconds(STARTED_AT, TEN_SECONDS);
  let state = PanelState.start(suites, STARTED_AT);
  for (const item of suites.slice(0, FIVE_DONE)) {
    state = state.suiteFinished(item, failedOrInterrupted(now, null));
  }
  state = state.suiteFinished(
    suites[FIVE_DONE],
    failedOrInterrupted(now, SuiteTermination.interrupted),
  );
  for (const item of suites.slice(FIVE_DONE + 1)) {
    state = state.suiteFinished(item, notRunResult(NotRunReason.interrupt));
  }
  state = state.stopping(StopReason.interrupt, true);

  const lines = drawText(state, now, {
    columns: PANEL_COLS_72,
    rows: ROWS_10,
    charset: Charset.unicode,
  });
  expect(lines.some((line) => line.includes('■ suite-5'))).toBe(true);
  expect(lines.some((line) => line.includes('+4 more problems'))).toBe(true);
  expect(lines.some((line) => line.includes('− 6 not run'))).toBe(true);
  expect(lines.at(-1)).toBe('  Press Ctrl-C again to force quit');
});

test('medium 50-column panel uses 8-cell bar, caps running percent at 99%, and supports count without total', () => {
  const suites: SuiteIdentity[] = [
    { key: 'full', name: 'full', runner: 'Vitest' },
    { key: 'open', name: 'open', runner: 'Vitest' },
  ];
  const now = addSeconds(STARTED_AT, TEN_SECONDS);
  const state = PanelState.start(suites, STARTED_AT)
    .suiteStarted(suites[0], STARTED_AT)
    .suiteProgress(
      suites[0],
      countReading({ done: TEN_TOTAL, total: TEN_TOTAL }),
    )
    .suiteStarted(suites[1], STARTED_AT)
    .suiteProgress(suites[1], countReading({ done: FIVE_DONE, total: null }))
    .tick();
  const lines = drawText(state, now, {
    columns: COLS_50,
    rows: ROWS_10,
    charset: Charset.unicode,
  });
  expect(lines[2]).toContain('███████░  99%  10/10');
  expect(lines[2]).not.toContain('Vitest');
  expect(lines[3]).toContain('5 done');
});

test('collapsed live panel stays within row budget when terminal shrinks below 8 rows', () => {
  const { state, now } = parallelLiveState();
  const sixRows = drawText(state, now, {
    columns: PANEL_COLS_72,
    rows: ROWS_6,
    charset: Charset.unicode,
  });
  expect(sixRows).toHaveLength(ONE_BODY_TOTAL_LINES);
  expect(sixRows[2]).toBe('  ✔ 3 passed');
  expect(sixRows.some((line) => line.includes('queued'))).toBe(false);

  const fourRows = drawText(state, now, {
    columns: PANEL_COLS_72,
    rows: ROWS_4,
    charset: Charset.unicode,
  });
  expect(fourRows).toHaveLength(CHROME_ONLY_LINES);
});
