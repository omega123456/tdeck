import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { array, looseObject, number, optional, parse, string, } from 'valibot';
import { countOutcomes } from "../../model/counts.js";
import { messageLines } from "../failure-text.js";
import { projectPath } from "../report-paths.js";
import { mergeReports } from "./merge.js";
export const PLAYWRIGHT_JSON_FORMAT = 'playwright-json';
const SETUP_TEST_NAME = 'Playwright setup';
const OUTCOME_BY_STATUS = new Map([
    ['expected', 'passed'],
    ['unexpected', 'failed'],
    ['flaky', 'flaky'],
    ['skipped', 'skipped'],
]);
const ErrorSchema = looseObject({
    message: optional(string(), ''),
    location: optional(looseObject({ file: string(), line: number() })),
});
const OutputChunk = looseObject({ text: optional(string(), '') });
const ResultSchema = looseObject({
    error: optional(ErrorSchema),
    stderr: optional(array(OutputChunk), []),
});
const TestSchema = looseObject({
    status: string(),
    results: array(ResultSchema),
});
const SpecSchema = looseObject({
    title: string(),
    file: string(),
    line: number(),
    tests: array(TestSchema),
});
const SuiteSchema = looseObject({
    specs: optional(array(SpecSchema), []),
    suites: optional(array(looseObject({})), []),
});
const ReportSchema = looseObject({
    config: looseObject({ rootDir: string() }),
    suites: array(looseObject({})),
    errors: optional(array(ErrorSchema), []),
});
const suiteNode = (raw) => {
    const suite = parse(SuiteSchema, raw);
    return { specs: suite.specs, suites: suite.suites.map(suiteNode) };
};
const collectSpecs = (suites) => suites.flatMap((suite) => [...suite.specs, ...collectSpecs(suite.suites)]);
const specLocation = (spec, context) => ({
    file: projectPath(context.adapter, path.join(context.rootDir, spec.file)),
    line: spec.line,
});
function errorLocation(error, fallback, context) {
    if (error.location === undefined)
        return fallback;
    return {
        file: projectPath(context.adapter, error.location.file),
        line: error.location.line,
    };
}
const lastError = (test) => test.results.findLast((result) => result.error !== undefined)?.error ?? {
    message: '',
};
function testFailure(entry, context) {
    const error = lastError(entry.test);
    return {
        location: errorLocation(error, specLocation(entry.spec, context), context),
        test: entry.spec.title,
        message: messageLines(error.message),
    };
}
const setupFailure = (error, context) => ({
    location: errorLocation(error, null, context),
    test: SETUP_TEST_NAME,
    message: messageLines(error.message),
});
const outcomeOf = (entry) => OUTCOME_BY_STATUS.get(entry.test.status);
const stderrText = (entry) => entry.test.results
    .flatMap((result) => result.stderr.map((chunk) => chunk.text))
    .join('');
function outputsOf(entries, context) {
    const withOutput = entries.filter((entry) => stderrText(entry).length > 0);
    const byFile = Map.groupBy(withOutput, (entry) => specLocation(entry.spec, context).file);
    return [...byFile].map(([file, fileEntries]) => ({
        file: file,
        output: fileEntries.map(stderrText).join('\n'),
    }));
}
async function readReport(file, adapter) {
    const report = parse(ReportSchema, JSON.parse(await readFile(file, 'utf8')));
    const context = {
        adapter: adapter,
        rootDir: adapter.toHost(report.config.rootDir),
    };
    const entries = collectSpecs(report.suites.map(suiteNode)).flatMap((spec) => spec.tests.map((test) => ({ spec: spec, test: test })));
    const outcomes = entries
        .map(outcomeOf)
        .filter((outcome) => outcome !== undefined);
    return {
        counts: countOutcomes(outcomes),
        failures: [
            ...entries
                .filter((entry) => outcomeOf(entry) === 'failed')
                .map((entry) => testFailure(entry, context)),
            ...report.errors.map((error) => setupFailure(error, context)),
        ],
        outputs: outputsOf(entries, context),
    };
}
export const playwrightJsonAdapter = {
    name: PLAYWRIGHT_JSON_FORMAT,
    read: async (context) => mergeReports(await Promise.all(context.files.map((file) => readReport(file, context)))),
};
