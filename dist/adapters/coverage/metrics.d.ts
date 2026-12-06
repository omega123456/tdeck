import type { MetricValues } from '../../model/coverage.ts';
export type PartialMetricValues = Readonly<Record<string, number | undefined>>;
export declare const declaredValues: (metrics: readonly string[], values: PartialMetricValues) => MetricValues;
