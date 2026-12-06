import { countOutcomes } from "../../model/counts.js";
import { findLocation, messageLines } from "../failure-text.js";
import { projectPath } from "../report-paths.js";
import { attributeOf, childElement, elementsNamed, hasChild, readXml, textOf, } from "../xml.js";
export const JUNIT_FORMAT = 'junit';
const isFailed = (element) => hasChild(element, 'failure') || hasChild(element, 'error');
const isFlaky = (element) => hasChild(element, 'flakyFailure') || hasChild(element, 'flakyError');
function outcomeOf(element) {
    if (isFailed(element))
        return 'failed';
    if (hasChild(element, 'skipped'))
        return 'skipped';
    if (isFlaky(element))
        return 'flaky';
    return 'passed';
}
function problemText(problem) {
    if (problem === undefined)
        return '';
    const text = textOf(problem);
    if (text.trim().length > 0)
        return text;
    return attributeOf(problem, 'message') ?? '';
}
const failureElement = (element) => childElement(element, 'failure') ?? childElement(element, 'error');
function testFileOf(element, context) {
    const file = attributeOf(element, 'file');
    if (file !== null)
        return projectPath(context, file);
    return attributeOf(element, 'classname') ?? '';
}
const stderrOf = (element) => {
    const stderr = childElement(element, 'system-err');
    return stderr === undefined ? '' : textOf(stderr);
};
const toTestCase = (element, context) => ({
    file: testFileOf(element, context),
    name: attributeOf(element, 'name') ?? '',
    outcome: outcomeOf(element),
    failureText: problemText(failureElement(element)),
    stderr: stderrOf(element),
});
async function readTestCases(file, context) {
    const nodes = await readXml(file);
    return elementsNamed(nodes, 'testcase').map((element) => toTestCase(element, context));
}
const failureOf = (testCase, context) => ({
    location: findLocation(testCase.failureText, context),
    test: testCase.name,
    message: messageLines(testCase.failureText),
});
const hasStderr = (testCase) => testCase.stderr.trim().length > 0;
function outputsOf(testCases) {
    const byFile = Map.groupBy(testCases.filter(hasStderr), (testCase) => testCase.file);
    return [...byFile].map(([file, entries]) => ({
        file: file,
        output: entries.map((entry) => entry.stderr).join('\n'),
    }));
}
async function readJunit(context) {
    const perFile = await Promise.all(context.files.map((file) => readTestCases(file, context)));
    const testCases = perFile.flat();
    return {
        counts: countOutcomes(testCases.map((testCase) => testCase.outcome)),
        failures: testCases
            .filter((testCase) => testCase.outcome === 'failed')
            .map((testCase) => failureOf(testCase, context)),
        outputs: outputsOf(testCases),
    };
}
export const junitAdapter = {
    name: JUNIT_FORMAT,
    read: readJunit,
};
