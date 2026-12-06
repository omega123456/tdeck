import { stripVTControlCharacters } from 'node:util';
import { expect, test } from 'vitest';
import { Charset } from '../../src/plugins/contracts.ts';
import { panelWidthFor } from '../../src/reporters/view/columns.ts';
import {
  painterFor,
  plainPainter,
  renderStyledLine,
} from '../../src/reporters/view/format.ts';
import { glyphsFor } from '../../src/reporters/view/glyphs.ts';
import { renderSummary } from '../../src/reporters/view/summary.ts';
import { FakeStream } from '../builders.ts';
import {
  failedOnWarningsRun,
  failedSummaryRun,
  OUTPUT_DIR,
  PANEL_COLS_72,
  passedWithWarningsRun,
  PROJECT_ROOT,
} from './wireframe-data.ts';

function summaryLines(
  run: ReturnType<typeof failedSummaryRun>,
  options: { failOnWarnings: boolean; charset: Charset; coloured?: boolean },
): string[] {
  const glyphs = glyphsFor(options.charset);
  const width = panelWidthFor(PANEL_COLS_72);
  const painter = options.coloured
    ? painterFor(
        new FakeStream({ isTTY: true, columns: PANEL_COLS_72, rows: 24 }),
        {},
      )
    : plainPainter;
  return renderSummary(run, {
    title: 'myapp',
    failOnWarnings: options.failOnWarnings,
    projectRoot: PROJECT_ROOT,
    outputDir: OUTPUT_DIR,
    glyphs: glyphs,
    columns: PANEL_COLS_72,
  }).map((line) =>
    renderStyledLine(line, painter, {
      width: width,
      ellipsis: glyphs.ellipsis,
    }),
  );
}

const EXPECTED_FAILED_UNICODE = [
  'myapp                                                     FAILED  1m 12s',
  '────────────────────────────────────────────────────────────────────────',
  '  ▲ frontend  Vitest      212 passed                                 31s',
  '      coverage  lines 92.1/90  functions 90.4/90  statements 91.8/90',
  '  ✖ core      nextest     240 passed                                 44s',
  '      coverage  lines 91.3/90  functions 86.2/90  regions 81.0/80',
  '  ✖ billing   PHPUnit     41 passed  3 failed                        40s',
  '      coverage  lines 88.0/90  branches 72.4/70',
  '  ⊘ api       pytest      cancelled  57 passed                       18s',
  '  − e2e       Playwright  not run  stopped by bail',
  '',
  '  Scope    5 of 10 suites   --exclude-tag slow',
  '  Bail     stopped after 2 failures   1 cancelled   1 not run',
  '',
  '  Coverage below gate',
  '      core      src/sync/remote.rs                  functions 61.5/90',
  '      core      src/blob/protocol.rs                functions 78.0/90',
  '      billing   …ice/Tax/ReducedRateCalculator.php  lines 64.2/90',
  '',
  '  ▲ Warnings  4 in 2 labels',
  '      React act(...) not wrapped          3   frontend',
  '        src/tests/refresh.test.tsx        2',
  '        src/tests/files.test.tsx          1',
  '        first: An update to FilesTree inside a test was not wrapped in …',
  '      DeprecationWarning                  1   billing',
  '        tests/Unit/LegacyRateTest.php     1',
  '        first: Rate::legacy() is deprecated, use Rate::of() instead.',
  '',
  '  Failures  4, showing 4',
  '  ✖ billing   tests/Unit/InvoiceTest.php:48',
  '      it applies the reduced VAT rate',
  '      Failed asserting that 19.0 is identical to 7.0.',
  '      --- Expected',
  '      +++ Actual',
  '      +2 more lines in test-results/logs/billing.log',
  '  ✖ billing   tests/Unit/InvoiceTest.php:73',
  '      it rounds totals to two decimals',
  '      Failed asserting that 10.004 matches expected 10.0.',
  '  ✖ billing   tests/Feature/CheckoutTest.php:121',
  '      it rejects an expired card',
  '      Expected response status code [422] but received 500.',
  '  ✖ core',
  '      coverage below gate',
  '      full output in test-results/logs/core.log',
  '────────────────────────────────────────────────────────────────────────',
  '  FAILED   exit 1',
  '  logs     test-results/logs/',
  '  report   test-results/tdeck-report.json',
];

test('failed run final summary matches wireframe exactly in Unicode, ASCII, and colour-stripped output', () => {
  const run = failedSummaryRun();
  expect(
    summaryLines(run, { failOnWarnings: false, charset: Charset.unicode }),
  ).toEqual(EXPECTED_FAILED_UNICODE);

  const coloured = summaryLines(run, {
    failOnWarnings: false,
    charset: Charset.unicode,
    coloured: true,
  });
  expect(coloured[0]).not.toBe(EXPECTED_FAILED_UNICODE[0]);
  expect(coloured.map(stripVTControlCharacters)).toEqual(
    EXPECTED_FAILED_UNICODE,
  );

  const ascii = summaryLines(run, {
    failOnWarnings: false,
    charset: Charset.ascii,
  });
  expect(ascii[1]).toBe('-'.repeat(PANEL_COLS_72 - 1));
  expect(ascii[2]).toContain('  ! frontend');
  expect(ascii[4]).toContain('  x core');
  expect(ascii[8]).toContain('  / api');
  expect(ascii[9]).toContain('  - e2e');
  expect(ascii[19]).toBe('  ! Warnings  4 in 2 labels');
});

test('PASSED WITH WARNINGS final summary matches wireframe exactly in Unicode and ASCII', () => {
  const run = passedWithWarningsRun();
  expect(
    summaryLines(run, { failOnWarnings: false, charset: Charset.unicode }),
  ).toEqual([
    'myapp                                       PASSED WITH WARNINGS  1m 49s',
    '────────────────────────────────────────────────────────────────────────',
    '  ▲ frontend  Vitest      212 passed                                 29s',
    '      coverage  skipped (--no-coverage)',
    '  ✔ core      nextest     240 passed                                 17s',
    '      coverage  skipped (--no-coverage)',
    '  ✔ e2e       Playwright  37 passed  1 flaky  2 skipped           1m 03s',
    '',
    '  ▲ Warnings  3 in 1 label',
    '      React act(...) not wrapped          3   frontend',
    '        src/tests/refresh.test.tsx        2',
    '        src/tests/files.test.tsx          1',
    '        first: An update to FilesTree inside a test was not wrapped in …',
    '────────────────────────────────────────────────────────────────────────',
    '  PASSED WITH WARNINGS   exit 0',
    '  logs     test-results/logs/',
    '  report   test-results/tdeck-report.json',
  ]);

  const ascii = summaryLines(run, {
    failOnWarnings: false,
    charset: Charset.ascii,
  });
  expect(ascii[2]).toContain('  ! frontend');
  expect(ascii[4]).toContain('  + core');
  expect(ascii[8]).toBe('  ! Warnings  3 in 1 label');
});

test('FAILED ON WARNINGS final summary with ungated metrics and file-less warnings matches wireframe exactly', () => {
  const run = failedOnWarningsRun();
  expect(
    summaryLines(run, { failOnWarnings: true, charset: Charset.unicode }),
  ).toEqual([
    'myapp                                         FAILED ON WARNINGS  1m 31s',
    '────────────────────────────────────────────────────────────────────────',
    '  ✔ frontend  Vitest   212 passed                                    30s',
    '      coverage  lines 92.1/90  functions 90.4/90  statements 91.8/90',
    '  ▲ core      nextest  240 passed                                    45s',
    '      coverage  no report',
    '  ✔ api       pytest   57 passed                                     12s',
    '      coverage  lines 84.3  branches 71.0',
    '',
    '  ▲ Warnings  1 in 1 label',
    '      coverage report missing             1   core',
    '        expected test-results/core-coverage.json',
    '────────────────────────────────────────────────────────────────────────',
    '  FAILED ON WARNINGS   exit 1',
    '  logs     test-results/logs/',
    '  report   test-results/tdeck-report.json',
  ]);
});

test('bail threshold 1 names trigger suite in Bail line', () => {
  const run = {
    ...failedSummaryRun(),
    bail: {
      triggerSuite: 'billing',
      failureCount: 1,
      cancelledCount: 0,
      notRunCount: 1,
    },
  };
  const lines = summaryLines(run, {
    failOnWarnings: false,
    charset: Charset.unicode,
  });
  expect(lines).toContain(
    '  Bail     stopped after 1 failure in billing   1 not run',
  );
});
