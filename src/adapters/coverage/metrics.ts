import type { MetricValues } from '../../model/coverage.ts';

export type PartialMetricValues = Readonly<Record<string, number | undefined>>;

const isPresent = (
  entry: [string, number | undefined],
): entry is [string, number] => entry[1] !== undefined;

export const declaredValues = (
  metrics: readonly string[],
  values: PartialMetricValues,
): MetricValues =>
  Object.fromEntries(
    metrics
      .map((metric): [string, number | undefined] => [metric, values[metric]])
      .filter(isPresent),
  );
