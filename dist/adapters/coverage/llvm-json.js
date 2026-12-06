import { readFile } from 'node:fs/promises';
import { array, looseObject, number, parse, record, string, } from 'valibot';
import { projectPath } from "../report-paths.js";
import { declaredValues } from "./metrics.js";
export const LLVM_JSON_FORMAT = 'llvm-json';
const METRICS = ['lines', 'functions', 'regions'];
const Summary = record(string(), looseObject({ percent: number() }));
const ExportSchema = looseObject({
    data: array(looseObject({
        totals: Summary,
        files: array(looseObject({ filename: string(), summary: Summary })),
    })),
});
const valuesOf = (summary) => declaredValues(METRICS, Object.fromEntries(Object.entries(summary).map(([name, metric]) => [name, metric.percent])));
async function readLlvmSummary(context) {
    const text = await readFile(context.file, 'utf8');
    const coverageExport = parse(ExportSchema, JSON.parse(text)).data.at(0);
    if (coverageExport === undefined)
        return null;
    return {
        totals: valuesOf(coverageExport.totals),
        files: coverageExport.files.map((entry) => ({
            file: projectPath(context, entry.filename),
            values: valuesOf(entry.summary),
        })),
    };
}
export const llvmJsonAdapter = {
    name: LLVM_JSON_FORMAT,
    metrics: METRICS,
    read: readLlvmSummary,
};
