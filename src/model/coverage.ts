export type MetricValues = Readonly<Record<string, number>>;

export type CoverageGates = Readonly<Record<string, number>>;

export interface FileCoverage {
  readonly file: string;
  readonly values: MetricValues;
}

export interface CoverageSummary {
  readonly totals: MetricValues;
  readonly files: readonly FileCoverage[];
}

export interface CoverageMetric {
  readonly name: string;
  readonly value: number;
  readonly gate: number | null;
  readonly met: boolean;
}

export interface FileBelowGate {
  readonly file: string;
  readonly metric: CoverageMetric;
}

export const CoverageStatus = {
  measured: 'measured',
  skipped: 'skipped',
  noReport: 'no report',
  notConfigured: 'not configured',
} as const;

export type CoverageStatus =
  (typeof CoverageStatus)[keyof typeof CoverageStatus];

export interface MeasuredCoverage {
  readonly status: typeof CoverageStatus.measured;
  readonly metrics: readonly CoverageMetric[];
  readonly filesBelowGate: readonly FileBelowGate[];
}

export interface UnmeasuredCoverage {
  readonly status: Exclude<CoverageStatus, typeof CoverageStatus.measured>;
}

export type CoverageEvaluation = MeasuredCoverage | UnmeasuredCoverage;

export const coverageSkipped: UnmeasuredCoverage = {
  status: CoverageStatus.skipped,
};

export const coverageNoReport: UnmeasuredCoverage = {
  status: CoverageStatus.noReport,
};

export const coverageNotConfigured: UnmeasuredCoverage = {
  status: CoverageStatus.notConfigured,
};

export const gatedMetric = (
  name: string,
  value: number,
  gate: number,
): CoverageMetric => ({
  name: name,
  value: value,
  gate: gate,
  met: value >= gate,
});

export const ungatedMetric = (name: string, value: number): CoverageMetric => ({
  name: name,
  value: value,
  gate: null,
  met: true,
});

const valueOf = (values: MetricValues, name: string): number =>
  values[name] ?? 0;

const metricsAgainstGates = (
  gates: CoverageGates,
  values: MetricValues,
): CoverageMetric[] =>
  Object.entries(gates).map(([name, gate]) =>
    gatedMetric(name, valueOf(values, name), gate),
  );

const ungatedMetrics = (values: MetricValues): CoverageMetric[] =>
  Object.entries(values).map(([name, value]) => ungatedMetric(name, value));

const hasGates = (gates: CoverageGates): boolean =>
  Object.keys(gates).length > 0;

const shortfall = (metric: CoverageMetric): number =>
  metric.value - (metric.gate ?? 0);

const byShortfall = (left: CoverageMetric, right: CoverageMetric): number =>
  shortfall(left) - shortfall(right);

const weakestMetric = (
  gates: CoverageGates,
  values: MetricValues,
): CoverageMetric | undefined =>
  metricsAgainstGates(gates, values).toSorted(byShortfall).at(0);

const fileBelowGate = (
  gates: CoverageGates,
  entry: FileCoverage,
): FileBelowGate[] => {
  const metric = weakestMetric(gates, entry.values);
  if (metric === undefined || metric.met) return [];
  return [{ file: entry.file, metric: metric }];
};

const byWeakestValue = (left: FileBelowGate, right: FileBelowGate): number =>
  left.metric.value - right.metric.value;

const filesBelowGate = (
  gates: CoverageGates,
  files: readonly FileCoverage[],
): FileBelowGate[] =>
  files
    .flatMap((entry) => fileBelowGate(gates, entry))
    .toSorted(byWeakestValue);

export interface CoverageAgainstGates {
  readonly gates: CoverageGates;
  readonly summary: CoverageSummary;
}

export const coverageAgainst = ({
  gates,
  summary,
}: CoverageAgainstGates): MeasuredCoverage => ({
  status: CoverageStatus.measured,
  metrics: hasGates(gates)
    ? metricsAgainstGates(gates, summary.totals)
    : ungatedMetrics(summary.totals),
  filesBelowGate: filesBelowGate(gates, summary.files),
});

export const isMeasured = (
  coverage: CoverageEvaluation,
): coverage is MeasuredCoverage => coverage.status === CoverageStatus.measured;

const everyMetricMet = (coverage: MeasuredCoverage): boolean =>
  coverage.metrics.every((metric) => metric.met);

export const coverageMet = (coverage: CoverageEvaluation): boolean => {
  if (!isMeasured(coverage)) return true;
  return everyMetricMet(coverage);
};

export const coverageFailed = (coverage: CoverageEvaluation): boolean =>
  !coverageMet(coverage);
