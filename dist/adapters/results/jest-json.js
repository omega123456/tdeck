import { readFile } from 'node:fs/promises';
import { array, looseObject, optional, parse, string, } from 'valibot';
import { countOutcomes } from "../../model/counts.js";
import { findLocation, messageLines } from "../failure-text.js";
import { projectPath } from "../report-paths.js";
import { mergeReports } from "./merge.js";
export const JEST_JSON_FORMAT = 'jest-json';
const OUTCOME_BY_STATUS = new Map([
    ['passed', 'passed'],
    ['failed', 'failed'],
    ['pending', 'skipped'],
    ['todo', 'skipped'],
    ['disabled', 'skipped'],
]);
const FAILED_STATUS = 'failed';
const MESSAGE_SEPARATOR = '\n';
const AssertionSchema = looseObject({
    status: string(),
    fullName: string(),
    failureMessages: optional(array(string()), []),
});
const TestFileSchema = looseObject({
    name: string(),
    status: optional(string(), ''),
    message: optional(string(), ''),
    assertionResults: optional(array(AssertionSchema), []),
});
const ReportSchema = looseObject({ testResults: array(TestFileSchema) });
function assertionFailure(assertion, context) {
    const text = assertion.failureMessages.join(MESSAGE_SEPARATOR);
    return {
        location: findLocation(text, context),
        test: assertion.fullName,
        message: messageLines(assertion.failureMessages.at(0) ?? ''),
    };
}
const failedWithoutTests = (testFile) => testFile.status === FAILED_STATUS && testFile.assertionResults.length === 0;
function fileFailures(testFile, context) {
    if (!failedWithoutTests(testFile))
        return [];
    return [
        {
            location: null,
            test: projectPath(context, testFile.name),
            message: messageLines(testFile.message),
        },
    ];
}
function failuresOf(testFile, context) {
    const failedAssertions = testFile.assertionResults.filter((assertion) => assertion.status === FAILED_STATUS);
    return [
        ...fileFailures(testFile, context),
        ...failedAssertions.map((assertion) => assertionFailure(assertion, context)),
    ];
}
function outputsOf(testFiles, context) {
    return testFiles
        .filter((testFile) => testFile.message.length > 0)
        .map((testFile) => ({
        file: projectPath(context, testFile.name),
        output: testFile.message,
    }));
}
const outcomesOf = (testFiles) => testFiles
    .flatMap((testFile) => testFile.assertionResults)
    .map((assertion) => OUTCOME_BY_STATUS.get(assertion.status))
    .filter((outcome) => outcome !== undefined);
async function readReport(file, context) {
    const report = parse(ReportSchema, JSON.parse(await readFile(file, 'utf8')));
    return {
        counts: countOutcomes(outcomesOf(report.testResults)),
        failures: report.testResults.flatMap((testFile) => failuresOf(testFile, context)),
        outputs: outputsOf(report.testResults, context),
    };
}
export const jestJsonAdapter = {
    name: JEST_JSON_FORMAT,
    read: async (context) => mergeReports(await Promise.all(context.files.map((file) => readReport(file, context)))),
};
