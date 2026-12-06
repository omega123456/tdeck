import { readFile } from 'node:fs/promises';
import { looseObject, number, parse, record, string, union, } from 'valibot';
import { projectPath } from "../report-paths.js";
import { declaredValues } from "./metrics.js";
export const ISTANBUL_SUMMARY_FORMAT = 'istanbul-summary';
const METRICS = ['lines', 'functions', 'statements', 'branches'];
const TOTAL_KEY = 'total';
const FULL_PERCENT = 100;
const MetricSchema = looseObject({ pct: union([number(), string()]) });
const SummarySchema = record(string(), record(string(), MetricSchema));
const percentValue = (pct) => typeof pct === 'number' ? pct : FULL_PERCENT;
const valuesOf = (metrics) => declaredValues(METRICS, Object.fromEntries(Object.entries(metrics).map(([name, metric]) => [
    name,
    percentValue(metric.pct),
])));
async function readIstanbulSummary(context) {
    const text = await readFile(context.file, 'utf8');
    const { [TOTAL_KEY]: total, ...files } = parse(SummarySchema, JSON.parse(text));
    return {
        totals: valuesOf(total ?? {}),
        files: Object.entries(files).map(([file, metrics]) => ({
            file: projectPath(context, file),
            values: valuesOf(metrics),
        })),
    };
}
export const istanbulSummaryAdapter = {
    name: ISTANBUL_SUMMARY_FORMAT,
    metrics: METRICS,
    read: readIstanbulSummary,
};
