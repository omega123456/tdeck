import { readFile } from 'node:fs/promises';
import { addCovered, noneCovered, percentOf, projectPath, } from "../report-paths.js";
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
function fieldOf(line) {
    const separatorAt = line.indexOf(FIELD_SEPARATOR);
    return [line.slice(0, separatorAt), line.slice(separatorAt + 1)];
}
const fieldsOf = (recordText) => new Map(recordText
    .split(NEWLINE)
    .filter((line) => line.includes(FIELD_SEPARATOR))
    .map(fieldOf));
const numberField = (fields, key) => Number(fields.get(key) ?? 0);
const countersOf = (fields) => Object.fromEntries(Object.entries(COUNTER_KEYS).map(([metric, keys]) => [
    metric,
    {
        covered: numberField(fields, keys.hit),
        total: numberField(fields, keys.found),
    },
]));
const recordsOf = (text) => text
    .split(END_OF_RECORD)
    .map(fieldsOf)
    .filter((fields) => fields.has(SOURCE_FILE_KEY))
    .map((fields) => ({
    file: fields.get(SOURCE_FILE_KEY) ?? '',
    counters: countersOf(fields),
}));
const valuesOf = (counters) => Object.fromEntries(METRICS.map((metric) => [metric, percentOf(counters[metric])]));
const totalCounters = (records) => Object.fromEntries(METRICS.map((metric) => [
    metric,
    records
        .map((record) => record.counters[metric])
        .reduce(addCovered, noneCovered()),
]));
async function readLcov(context) {
    const records = recordsOf(await readFile(context.file, 'utf8'));
    return {
        totals: valuesOf(totalCounters(records)),
        files: records.map((record) => ({
            file: projectPath(context, record.file),
            values: valuesOf(record.counters),
        })),
    };
}
export const lcovAdapter = {
    name: LCOV_FORMAT,
    metrics: METRICS,
    read: readLcov,
};
