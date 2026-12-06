export const CoverageStatus = {
    measured: 'measured',
    skipped: 'skipped',
    noReport: 'no report',
    notConfigured: 'not configured',
};
export const coverageSkipped = {
    status: CoverageStatus.skipped,
};
export const coverageNoReport = {
    status: CoverageStatus.noReport,
};
export const coverageNotConfigured = {
    status: CoverageStatus.notConfigured,
};
export const gatedMetric = (name, value, gate) => ({
    name: name,
    value: value,
    gate: gate,
    met: value >= gate,
});
export const ungatedMetric = (name, value) => ({
    name: name,
    value: value,
    gate: null,
    met: true,
});
const valueOf = (values, name) => values[name] ?? 0;
const metricsAgainstGates = (gates, values) => Object.entries(gates).map(([name, gate]) => gatedMetric(name, valueOf(values, name), gate));
const ungatedMetrics = (values) => Object.entries(values).map(([name, value]) => ungatedMetric(name, value));
const hasGates = (gates) => Object.keys(gates).length > 0;
const shortfall = (metric) => metric.value - (metric.gate ?? 0);
const byShortfall = (left, right) => shortfall(left) - shortfall(right);
const weakestMetric = (gates, values) => metricsAgainstGates(gates, values).toSorted(byShortfall).at(0);
const fileBelowGate = (gates, entry) => {
    const metric = weakestMetric(gates, entry.values);
    if (metric === undefined || metric.met)
        return [];
    return [{ file: entry.file, metric: metric }];
};
const byWeakestValue = (left, right) => left.metric.value - right.metric.value;
const filesBelowGate = (gates, files) => files
    .flatMap((entry) => fileBelowGate(gates, entry))
    .toSorted(byWeakestValue);
export const coverageAgainst = ({ gates, summary, }) => ({
    status: CoverageStatus.measured,
    metrics: hasGates(gates)
        ? metricsAgainstGates(gates, summary.totals)
        : ungatedMetrics(summary.totals),
    filesBelowGate: filesBelowGate(gates, summary.files),
});
export const isMeasured = (coverage) => coverage.status === CoverageStatus.measured;
const everyMetricMet = (coverage) => coverage.metrics.every((metric) => metric.met);
export const coverageMet = (coverage) => {
    if (!isMeasured(coverage))
        return true;
    return everyMetricMet(coverage);
};
export const coverageFailed = (coverage) => !coverageMet(coverage);
