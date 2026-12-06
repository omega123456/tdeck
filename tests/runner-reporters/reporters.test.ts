import process from 'node:process';
import type { TestSpecification } from 'vitest/node';
import { afterEach, expect, test, vi } from 'vitest';
import { MarkerProgressReader } from '../../src/progress/marker.ts';
import JestProgressReporter from '../../src/runner-reporters/jest.ts';
import PlaywrightProgressReporter from '../../src/runner-reporters/playwright.ts';
import VitestProgressReporter from '../../src/runner-reporters/vitest.ts';

const TWO_SPECS = 2;
const THREE_SUITES = 3;

afterEach(() => {
  vi.restoreAllMocks();
});

function captureStdout(): string[] {
  const chunks: string[] = [];
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
    chunks.push(String(chunk));
    return true;
  });
  return chunks;
}

const reader = new MarkerProgressReader();

const readingsFrom = (chunks: readonly string[]) =>
  chunks.map((chunk) => reader.read(chunk.trim()).reading);

test('VitestProgressReporter emits count markers for test specifications and completed modules', () => {
  const chunks = captureStdout();
  const reporter = new VitestProgressReporter();
  const specs: TestSpecification[] = [];
  specs.length = TWO_SPECS;
  reporter.onTestRunStart(specs);
  reporter.onTestModuleEnd();
  reporter.onTestModuleEnd();
  expect(readingsFrom(chunks)).toEqual([
    { kind: 'count', done: 0, total: TWO_SPECS },
    { kind: 'count', done: 1, total: TWO_SPECS },
    { kind: 'count', done: TWO_SPECS, total: TWO_SPECS },
  ]);
});

test('JestProgressReporter emits count markers on run start and each finished test file', () => {
  const chunks = captureStdout();
  const reporter = new JestProgressReporter();
  reporter.onRunStart({ numTotalTestSuites: THREE_SUITES });
  reporter.onTestFileResult();
  expect(reporter.getLastError()).toBeUndefined();
  expect(readingsFrom(chunks)).toEqual([
    { kind: 'count', done: 0, total: THREE_SUITES },
    { kind: 'count', done: 1, total: THREE_SUITES },
  ]);
});

test('PlaywrightProgressReporter counts only final test attempts and disables stdio printing', () => {
  const chunks = captureStdout();
  const reporter = new PlaywrightProgressReporter();
  expect(reporter.printsToStdio()).toBe(false);
  reporter.onBegin({}, { allTests: () => ['first', 'second'] });
  const testCase = { expectedStatus: 'passed' as const, retries: 1 };
  reporter.onTestEnd(testCase, { status: 'failed', retry: 0 });
  reporter.onTestEnd(testCase, { status: 'passed', retry: 1 });
  reporter.onTestEnd(testCase, { status: 'failed', retry: 1 });
  expect(readingsFrom(chunks)).toEqual([
    { kind: 'count', done: 0, total: TWO_SPECS },
    { kind: 'count', done: 1, total: TWO_SPECS },
    { kind: 'count', done: TWO_SPECS, total: TWO_SPECS },
  ]);
});
