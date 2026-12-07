import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { jestJsonAdapter } from '../../src/adapters/results/jest-json.ts';
import { junitAdapter } from '../../src/adapters/results/junit.ts';
import { playwrightJsonAdapter } from '../../src/adapters/results/playwright-json.ts';
import { childText, elementsNamed, readXml } from '../../src/adapters/xml.ts';
import { fixture } from '../builders.ts';
import { sameHostPath } from '../fakes.ts';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tdeck-adapters-'));
  tempDirs.push(dir);
  return dir;
}

const contextFor = (
  files: readonly string[],
  root = '/project',
  cwd = root,
) => ({
  files: files,
  cwd: cwd,
  projectRoot: root,
  toHost: sameHostPath,
  failureLocation: null,
});

test('junit parses the vitest fixture counts, failure location, and stderr output', async () => {
  const report = await junitAdapter.read(
    contextFor([fixture('vitest-junit.xml')]),
  );
  expect(report.counts).toEqual({
    passed: 3,
    failed: 1,
    flaky: 0,
    skipped: 1,
  });
  expect(report.failures).toEqual([
    {
      location: { file: 'src/tests/sample.test.ts', line: 3 },
      test: 'fails on purpose',
      message: [
        "AssertionError: expected 'Open file' to be 'Open folder' // Object.is equality",
        'Expected: "Open folder"',
        'Received: "Open file"',
      ],
    },
  ]);
  expect(report.outputs).toHaveLength(1);
  expect(report.outputs[0].file).toBe('src/tests/sample.test.ts');
  expect(report.outputs[0].output).toContain('not wrapped in act(...)');
});

test('junit parses the nextest fixture including flakyFailure and cwd-relative locations', async () => {
  const report = await junitAdapter.read(
    contextFor(
      [fixture('nextest-junit.xml')],
      '/project',
      '/project/src-tauri',
    ),
  );
  expect(report.counts).toEqual({
    passed: 2,
    failed: 1,
    flaky: 1,
    skipped: 0,
  });
  expect(report.failures[0].location).toEqual({
    file: 'src-tauri/tests/integration/ipc.rs',
    line: 50,
  });
});

test('junit parses pytest, phpunit, and go fixtures accurately', async () => {
  const pytest = await junitAdapter.read(
    contextFor([fixture('pytest-junit.xml')]),
  );
  expect(pytest.counts).toEqual({
    passed: 2,
    failed: 1,
    flaky: 0,
    skipped: 1,
  });
  expect(pytest.failures[0].location).toEqual({
    file: 'tests/test_calc.py',
    line: 13,
  });

  const phpunit = await junitAdapter.read(
    contextFor([fixture('phpunit-junit.xml')], '/work'),
  );
  expect(phpunit.counts).toEqual({
    passed: 2,
    failed: 1,
    flaky: 0,
    skipped: 1,
  });
  expect(phpunit.failures[0].location).toEqual({
    file: 'tests/CalculatorTest.php',
    line: 17,
  });

  const goReport = await junitAdapter.read(
    contextFor([fixture('go/junit.xml')]),
  );
  expect(goReport.counts).toEqual({
    passed: 1,
    failed: 1,
    flaky: 0,
    skipped: 1,
  });
  expect(goReport.failures[0].location).toEqual({
    file: 'calc_test.go',
    line: 14,
  });
});

test('junit handles bare testsuite roots, error elements, and merges multiple files', async () => {
  const dir = tempDir();
  const bareFile = path.join(dir, 'one.xml');
  const errorFile = path.join(dir, 'two.xml');
  writeFileSync(
    bareFile,
    '<testsuite name="bare"><testcase classname="a" name="ok" /><testcase classname="a" name="err"><error message="boom"/></testcase></testsuite>',
  );
  writeFileSync(
    errorFile,
    '<testsuites><testsuite name="b"><testcase classname="b" name="flaky"><flakyError message="retry"/></testcase></testsuite></testsuites>',
  );
  const report = await junitAdapter.read(
    contextFor([bareFile, errorFile], dir),
  );
  expect(report.counts).toEqual({
    passed: 1,
    failed: 1,
    flaky: 1,
    skipped: 0,
  });
  expect(report.failures[0].message).toEqual(['boom']);
  const nodes = await readXml(bareFile);
  expect(childText(elementsNamed(nodes, 'testcase')[0], 'missing')).toBeNull();
  expect(childText(elementsNamed(nodes, 'testcase')[1], 'error')).toBe('');
});

const PLAYWRIGHT_SETUP_FIXTURE = {
  config: { rootDir: 'e2e' },
  suites: [
    {
      specs: [
        {
          title: 'warns on stderr',
          file: 'a.spec.ts',
          line: 9,
          tests: [
            {
              status: 'expected',
              results: [{ stderr: [{ text: 'deprecation notice\n' }] }],
            },
          ],
        },
      ],
      suites: [],
    },
  ],
  errors: [{ message: 'global setup failed' }],
};

test('playwright-json parses nested suites, counts, ANSI-stripped errors, and setup errors', async () => {
  const report = await playwrightJsonAdapter.read(
    contextFor([fixture('playwright-report.json')]),
  );
  expect(report.counts).toEqual({
    passed: 1,
    failed: 1,
    flaky: 1,
    skipped: 1,
  });
  expect(report.failures).toEqual([
    {
      location: { file: 'e2e/shell.spec.ts', line: 121 },
      test: 'conflicted merge banner dark',
      message: [
        'Error: expect(page).toHaveScreenshot(expected)',
        '1204 pixels (ratio 0.01 of all image pixels) are different.',
      ],
    },
  ]);

  const dir = tempDir();
  const setupFile = path.join(dir, 'setup-err.json');
  writeFileSync(setupFile, JSON.stringify(PLAYWRIGHT_SETUP_FIXTURE));
  const withSetup = await playwrightJsonAdapter.read(
    contextFor([setupFile], dir),
  );
  expect(withSetup.failures).toEqual([
    {
      location: null,
      test: 'Playwright setup',
      message: ['global setup failed'],
    },
  ]);
  expect(withSetup.outputs).toEqual([
    { file: 'e2e/a.spec.ts', output: 'deprecation notice\n' },
  ]);
});

test('jest-json maps passed, failed, pending, todo, disabled and file-level errors', async () => {
  const report = await jestJsonAdapter.read(
    contextFor([fixture('jest-results.json')], '/project'),
  );
  expect(report.counts).toEqual({
    passed: 2,
    failed: 1,
    flaky: 0,
    skipped: 2,
  });
  expect(report.failures[0].test).toBe('divides wrongly on purpose');
  expect(report.failures[0].location).toEqual({
    file: '__tests__/math.test.js',
    line: 6,
  });

  const dir = tempDir();
  const brokenFile = path.join(dir, 'broken.json');
  writeFileSync(
    brokenFile,
    JSON.stringify({
      testResults: [
        {
          name: path.join(dir, 'broken.test.js'),
          status: 'failed',
          message: 'SyntaxError: Unexpected token',
          assertionResults: [],
        },
        {
          name: path.join(dir, 'disabled.test.js'),
          status: 'passed',
          message: '',
          assertionResults: [{ status: 'disabled', fullName: 'disabled case' }],
        },
      ],
    }),
  );
  const broken = await jestJsonAdapter.read(contextFor([brokenFile], dir));
  expect(broken.counts.skipped).toBe(1);
  expect(broken.failures).toEqual([
    {
      location: null,
      test: 'broken.test.js',
      message: ['SyntaxError: Unexpected token'],
    },
  ]);
  expect(broken.outputs).toEqual([
    { file: 'broken.test.js', output: 'SyntaxError: Unexpected token' },
  ]);
});
