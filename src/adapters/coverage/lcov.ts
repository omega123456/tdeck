import { readFile } from 'node:fs/promises';
import type { CoverageSummary, MetricValues } from '../../model/coverage.ts';
import type {
  CoverageAdapter,
  CoverageAdapterContext,
} from '../../plugins/contracts.ts';
import {
  addCovered,
  noneCovered,
  percentOf,
  projectPath,
  type CoveredTotal,
} from '../report-paths.ts';

export const LCOV_FORMAT = 'lcov';

const END_OF_RECORD = 'end_of_record';
const NEWLINE = /\r?\n/;
const FIELD_SEPARATOR = ':';
const SOURCE_FILE_KEY = 'SF';

const COUNTER_KEYS = {
  lines: { found: 'LF', hit: 'LH' },
  functions: { found: 'FNF', hit: 'FNH' },
  branches: { found: 'BRF', hit: 'BRH' },
};

const METRICS = Object.keys(COUNTER_KEYS);

type RecordCounters = Readonly<Record<string, CoveredTotal>>;

interface LcovRecord {
  readonly file: string;
  readonly counters: RecordCounters;
}

function fieldOf(line: string): [string, string] {
  const separatorAt = line.indexOf(FIELD_SEPARATOR);
  return [line.slice(0, separatorAt), line.slice(separatorAt + 1)];
}

const fieldsOf = (recordText: string): Map<string, string> =>
  new Map(
    recordText
      .split(NEWLINE)
      .filter((line) => line.includes(FIELD_SEPARATOR))
      .map(fieldOf),
  );

const numberField = (fields: Map<string, string>, key: string): number =>
  Number(fields.get(key) ?? 0);

const countersOf = (fields: Map<string, string>): RecordCounters =>
  Object.fromEntries(
    Object.entries(COUNTER_KEYS).map(([metric, keys]) => [
      metric,
      {
        covered: numberField(fields, keys.hit),
        total: numberField(fields, keys.found),
      },
    ]),
  );

const recordsOf = (text: string): LcovRecord[] =>
  text
    .split(END_OF_RECORD)
    .map(fieldsOf)
    .filter((fields) => fields.has(SOURCE_FILE_KEY))
    .map((fields) => ({
      file: fields.get(SOURCE_FILE_KEY) ?? '',
      counters: countersOf(fields),
    }));

const valuesOf = (counters: RecordCounters): MetricValues =>
  Object.fromEntries(
    METRICS.map((metric) => [metric, percentOf(counters[metric])]),
  );

const totalCounters = (records: readonly LcovRecord[]): RecordCounters =>
  Object.fromEntries(
    METRICS.map((metric) => [
      metric,
      records
        .map((record) => record.counters[metric])
        .reduce(addCovered, noneCovered()),
    ]),
  );

async function readLcov(
  context: CoverageAdapterContext,
): Promise<CoverageSummary> {
  const records = recordsOf(await readFile(context.file, 'utf8'));
  return {
    totals: valuesOf(totalCounters(records)),
    files: records.map((record) => ({
      file: projectPath(context, record.file),
      values: valuesOf(record.counters),
    })),
  };
}

export const lcovAdapter: CoverageAdapter = {
  name: LCOV_FORMAT,
  metrics: METRICS,
  read: readLcov,
};
