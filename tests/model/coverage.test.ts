import { expect, test } from 'vitest';
import {
  coverageAgainst,
  coverageFailed,
  coverageMet,
  coverageNoReport,
  coverageNotConfigured,
  coverageSkipped,
  CoverageStatus,
  isMeasured,
  type CoverageMetric,
  type CoverageSummary,
} from '../../src/model/coverage.ts';

const GATE = 90;
const REGIONS_GATE = 80;

const summary: CoverageSummary = {
  totals: { lines: 93, functions: 88, statements: 92, branches: 71 },
  files: [
    {
      file: 'src/lib/ipc.ts',
      values: { lines: 95, functions: 70, statements: 94, branches: 60 },
    },
    {
      file: 'src/stores/tabs.ts',
      values: { lines: 85, functions: 92, statements: 91, branches: 50 },
    },
    {
      file: 'src/App.tsx',
      values: { lines: 100, functions: 100, statements: 100, branches: 10 },
    },
  ],
};

const metricSummary = (metric: CoverageMetric) => ({
  name: metric.name,
  value: metric.value,
  gate: metric.gate,
  met: metric.met,
});

test('gated totals are compared with their gates in gate order', () => {
  const coverage = coverageAgainst({
    gates: { lines: GATE, functions: GATE, statements: GATE },
    summary: summary,
  });
  expect(coverage.status).toBe(CoverageStatus.measured);
  expect(coverage.metrics.map(metricSummary)).toEqual([
    { name: 'lines', value: 93, gate: GATE, met: true },
    { name: 'functions', value: 88, gate: GATE, met: false },
    { name: 'statements', value: 92, gate: GATE, met: true },
  ]);
  expect(coverageFailed(coverage)).toBe(true);
  expect(coverageMet(coverage)).toBe(false);
});

test('files below gate are named by their weakest gated metric, weakest first', () => {
  const coverage = coverageAgainst({
    gates: { lines: GATE, functions: GATE, statements: GATE },
    summary: summary,
  });
  expect(
    coverage.filesBelowGate.map((entry) => ({
      file: entry.file,
      ...metricSummary(entry.metric),
    })),
  ).toEqual([
    {
      file: 'src/lib/ipc.ts',
      name: 'functions',
      value: 70,
      gate: GATE,
      met: false,
    },
    {
      file: 'src/stores/tabs.ts',
      name: 'lines',
      value: 85,
      gate: GATE,
      met: false,
    },
  ]);
});

test('without gates every measured metric is shown ungated, always met, with no files below gate', () => {
  const coverage = coverageAgainst({ gates: {}, summary: summary });
  expect(coverage.metrics.map(metricSummary)).toEqual([
    { name: 'lines', value: 93, gate: null, met: true },
    { name: 'functions', value: 88, gate: null, met: true },
    { name: 'statements', value: 92, gate: null, met: true },
    { name: 'branches', value: 71, gate: null, met: true },
  ]);
  expect(coverage.filesBelowGate).toEqual([]);
  expect(coverageMet(coverage)).toBe(true);
});

test('a gate on a metric the report lacks counts as zero', () => {
  const coverage = coverageAgainst({
    gates: { regions: REGIONS_GATE },
    summary: { totals: { lines: 99 }, files: [] },
  });
  expect(coverage.metrics.map(metricSummary)).toEqual([
    { name: 'regions', value: 0, gate: REGIONS_GATE, met: false },
  ]);
});

test('skipped, no report and not configured coverage never fail a suite', () => {
  const unmeasured = [coverageSkipped, coverageNoReport, coverageNotConfigured];
  expect(unmeasured.map((coverage) => coverage.status)).toEqual([
    'skipped',
    'no report',
    'not configured',
  ]);
  expect(unmeasured.map(coverageMet)).toEqual([true, true, true]);
  expect(unmeasured.map(isMeasured)).toEqual([false, false, false]);
});
