import { countOutcomes, type Outcome } from '../../model/counts.ts';
import type { TestFailure } from '../../model/failure.ts';
import type {
  FileOutput,
  ResultAdapter,
  ResultAdapterContext,
  ResultReport,
} from '../../plugins/contracts.ts';
import { findLocation, messageLines } from '../failure-text.ts';
import { projectPath } from '../report-paths.ts';
import {
  attributeOf,
  childElement,
  elementsNamed,
  hasChild,
  readXml,
  textOf,
  type XmlElement,
} from '../xml.ts';

export const JUNIT_FORMAT = 'junit';

interface TestCase {
  readonly file: string;
  readonly name: string;
  readonly outcome: Outcome;
  readonly failureText: string;
  readonly stderr: string;
}

const isFailed = (element: XmlElement): boolean =>
  hasChild(element, 'failure') || hasChild(element, 'error');

const isFlaky = (element: XmlElement): boolean =>
  hasChild(element, 'flakyFailure') || hasChild(element, 'flakyError');

function outcomeOf(element: XmlElement): Outcome {
  if (isFailed(element)) return 'failed';
  if (hasChild(element, 'skipped')) return 'skipped';
  if (isFlaky(element)) return 'flaky';
  return 'passed';
}

function problemText(problem: XmlElement | undefined): string {
  if (problem === undefined) return '';
  const text = textOf(problem);
  if (text.trim().length > 0) return text;
  return attributeOf(problem, 'message') ?? '';
}

const failureElement = (element: XmlElement): XmlElement | undefined =>
  childElement(element, 'failure') ?? childElement(element, 'error');

function testFileOf(
  element: XmlElement,
  context: ResultAdapterContext,
): string {
  const file = attributeOf(element, 'file');
  if (file !== null) return projectPath(context, file);
  return attributeOf(element, 'classname') ?? '';
}

const stderrOf = (element: XmlElement): string => {
  const stderr = childElement(element, 'system-err');
  return stderr === undefined ? '' : textOf(stderr);
};

const toTestCase = (
  element: XmlElement,
  context: ResultAdapterContext,
): TestCase => ({
  file: testFileOf(element, context),
  name: attributeOf(element, 'name') ?? '',
  outcome: outcomeOf(element),
  failureText: problemText(failureElement(element)),
  stderr: stderrOf(element),
});

async function readTestCases(
  file: string,
  context: ResultAdapterContext,
): Promise<TestCase[]> {
  const nodes = await readXml(file);
  return elementsNamed(nodes, 'testcase').map((element) =>
    toTestCase(element, context),
  );
}

const failureOf = (
  testCase: TestCase,
  context: ResultAdapterContext,
): TestFailure => ({
  location: findLocation(testCase.failureText, context),
  test: testCase.name,
  message: messageLines(testCase.failureText),
});

const hasStderr = (testCase: TestCase): boolean =>
  testCase.stderr.trim().length > 0;

function outputsOf(testCases: readonly TestCase[]): FileOutput[] {
  const byFile = Map.groupBy(
    testCases.filter(hasStderr),
    (testCase) => testCase.file,
  );
  return [...byFile].map(([file, entries]) => ({
    file: file,
    output: entries.map((entry) => entry.stderr).join('\n'),
  }));
}

async function readJunit(context: ResultAdapterContext): Promise<ResultReport> {
  const perFile = await Promise.all(
    context.files.map((file) => readTestCases(file, context)),
  );
  const testCases = perFile.flat();
  return {
    counts: countOutcomes(testCases.map((testCase) => testCase.outcome)),
    failures: testCases
      .filter((testCase) => testCase.outcome === 'failed')
      .map((testCase) => failureOf(testCase, context)),
    outputs: outputsOf(testCases),
  };
}

export const junitAdapter: ResultAdapter = {
  name: JUNIT_FORMAT,
  read: readJunit,
};
