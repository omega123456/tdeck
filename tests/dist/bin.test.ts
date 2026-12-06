import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, expect, test } from 'vitest';
import { stringify } from 'yaml';

const REPO_ROOT = path.join(import.meta.dirname, '..', '..');
const DIST_BIN = path.join(REPO_ROOT, 'dist', 'cli', 'index.js');
const PACKAGE_JSON = path.join(REPO_ROOT, 'package.json');
const STUB_RUNNER = path.join(REPO_ROOT, 'tests', 'e2e', 'stubs', 'runner.mjs');
const PASSING_XML = '<testsuite name="smoke"><testcase name="ok"/></testsuite>';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

test('built bin prints the package version with --version and exits 0', () => {
  const expectedVersion = JSON.parse(
    readFileSync(PACKAGE_JSON, 'utf8'),
  ).version;
  const output = execFileSync(process.execPath, [DIST_BIN, '--version'], {
    encoding: 'utf8',
  });
  expect(output).toBe(`${expectedVersion}\n`);
});

test('built bin executes a stub suite end to end and writes tdeck-report.json', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tdeck-dist-'));
  tempDirs.push(dir);
  const junitPath = path.join(dir, 'junit.xml');
  writeFileSync(
    path.join(dir, 'tdeck.yml'),
    stringify({
      title: 'dist-smoke',
      suites: {
        smoke: {
          runner: 'Stub',
          command: [
            process.execPath,
            STUB_RUNNER,
            '--junit',
            junitPath,
            '--junit-xml',
            PASSING_XML,
          ],
          results: { format: 'junit', path: junitPath },
        },
      },
    }),
  );

  const output = execFileSync(process.execPath, [DIST_BIN], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, GITHUB_ACTIONS: '', CI: '' },
  });

  expect(output).toContain('smoke (Stub): passed, 1 passed');
  expect(output).toContain('tdeck: PASSED   exit 0');
  const reportFile = path.join(dir, 'test-results', 'tdeck-report.json');
  expect(existsSync(reportFile)).toBe(true);
  const report = JSON.parse(readFileSync(reportFile, 'utf8'));
  expect(report.title).toBe('dist-smoke');
  expect(report.verdict).toEqual({ label: 'PASSED', exitCode: 0 });
});
