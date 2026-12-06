import { existsSync } from 'node:fs';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { REPORT_FILE_NAME } from '../../src/reporters/json-report.ts';
import { FORCE_QUIT_EXIT_CODE } from '../../src/run/interrupt.ts';
import { fixture } from '../builders.ts';
import {
  createSignalController,
  PASSING_XML,
  readValidReport,
  runCli,
  stubCommand,
  TempProjects,
  waitForFile,
  waitUntilExited,
  WARNING_XML,
} from './harness.ts';

const projects = new TempProjects();
const THREE_SUITES = 3;

afterEach(() => projects.cleanup());

function hangingProject(pidFile: string): string {
  const dir = projects.create();
  const xml = path.join(dir, 'run.xml');
  const queuedXml = path.join(dir, 'queued.xml');
  return projects.create({
    concurrency: 1,
    suites: {
      hanging: {
        runner: 'Stub',
        command: stubCommand(['--grandchild-pid', pidFile, '--hang']),
        results: { format: 'junit', path: xml },
      },
      later: {
        runner: 'Stub',
        command: stubCommand([
          '--junit',
          queuedXml,
          '--junit-xml',
          PASSING_XML,
        ]),
        results: { format: 'junit', path: queuedXml },
      },
    },
  });
}

test('first Ctrl-C interrupts running suite, kills grandchild, writes summary and report, and exits 130', async () => {
  const scratch = projects.create();
  const pidFile = path.join(scratch, 'grandchild.pid');
  const projectDir = hangingProject(pidFile);
  const signals = createSignalController();

  const runPromise = runCli({ cwd: projectDir, signals: signals });
  const grandchildPid = Number(await waitForFile(pidFile));
  signals.fire();
  const output = await runPromise;

  expect(output.exitCode).toBe(FORCE_QUIT_EXIT_CODE);
  expect(output.stdout).toContain('hanging (Stub): interrupted');
  expect(output.stdout).toContain('later (Stub): not run, stopped by Ctrl-C');
  expect(output.stdout).toContain('tdeck: INTERRUPTED   exit 130');
  const report = readValidReport(projectDir);
  expect(report.verdict).toEqual({
    label: 'INTERRUPTED',
    exitCode: FORCE_QUIT_EXIT_CODE,
  });
  expect(report.suites[0].state).toBe('interrupted');
  expect(report.suites[1].notRunReason).toBe('stopped by Ctrl-C');
  expect(await waitUntilExited(grandchildPid)).toBe(true);
});

test('second Ctrl-C force-quits immediately with 130 without writing summary or JSON report', async () => {
  const scratch = projects.create();
  const pidFile = path.join(scratch, 'grandchild.pid');
  const projectDir = hangingProject(pidFile);
  const signals = createSignalController();

  const runPromise = runCli({ cwd: projectDir, signals: signals });
  const grandchildPid = Number(await waitForFile(pidFile));
  signals.fire();
  signals.fire();
  const output = await runPromise;

  expect(output.exitCalls).toEqual([FORCE_QUIT_EXIT_CODE]);
  expect(output.stdout).not.toContain('tdeck: INTERRUPTED');
  expect(
    existsSync(path.join(projectDir, 'test-results', REPORT_FILE_NAME)),
  ).toBe(false);
  expect(await waitUntilExited(grandchildPid)).toBe(true);
});

test('--tag, --exclude-tag, and --suite filter suites and show scope in output and report', async () => {
  const scratch = projects.create();
  const xmlFor = (name: string) => path.join(scratch, `${name}.xml`);
  const suiteWith = (name: string, tags: readonly string[]) => ({
    runner: 'Stub',
    tags: tags,
    command: stubCommand(['--junit', xmlFor(name), '--junit-xml', PASSING_XML]),
    results: { format: 'junit', path: xmlFor(name) },
  });
  const projectDir = projects.create({
    suites: {
      unit: suiteWith('unit', ['fast', 'core']),
      slow: suiteWith('slow', ['slow', 'core']),
      api: suiteWith('api', ['fast']),
    },
  });

  const byTag = await runCli({
    cwd: projectDir,
    argv: ['--tag', 'core', '--exclude-tag', 'slow'],
  });
  expect(byTag.exitCode).toBe(0);
  expect(byTag.stdout).toContain('Scope    1 of 3 suites');
  expect(byTag.stdout).toContain('--tag core --exclude-tag slow');
  const tagReport = readValidReport(projectDir);
  expect(tagReport.scope).toEqual({
    selected: 1,
    total: THREE_SUITES,
    filters: { suites: [], tags: ['core'], excludeTags: ['slow'] },
  });
  expect(tagReport.suites.map((suite) => suite.key)).toEqual(['unit']);

  const bySuite = await runCli({
    cwd: projectDir,
    argv: ['--suite', 'api'],
  });
  expect(bySuite.exitCode).toBe(0);
  expect(bySuite.stdout).toContain('--suite api');
  expect(readValidReport(projectDir).suites.map((suite) => suite.key)).toEqual([
    'api',
  ]);
});

test('--no-coverage skips gates and missing-report warnings, while missing coverage report warns when enabled', async () => {
  const scratch = projects.create();
  const xml = path.join(scratch, 'unit.xml');
  const cov = path.join(scratch, 'missing-cov.json');
  const projectDir = projects.create({
    failOnWarnings: false,
    suites: {
      unit: {
        runner: 'Stub',
        command: stubCommand(['--junit', xml, '--junit-xml', PASSING_XML]),
        results: { format: 'junit', path: xml },
        coverage: {
          format: 'istanbul-summary',
          path: cov,
          gates: { lines: 90 },
        },
      },
    },
  });

  const missingCov = await runCli({ cwd: projectDir });
  expect(missingCov.exitCode).toBe(0);
  expect(missingCov.stdout).toContain('coverage no report');
  expect(missingCov.stdout).toContain('coverage report missing');
  expect(missingCov.stdout).toContain('tdeck: PASSED WITH WARNINGS   exit 0');
  const missingReport = readValidReport(projectDir);
  expect(missingReport.suites[0].coverage.status).toBe('no report');
  expect(missingReport.suites[0].warnings[0].label).toBe(
    'coverage report missing',
  );

  const skippedCov = await runCli({
    cwd: projectDir,
    argv: ['--no-coverage'],
  });
  expect(skippedCov.exitCode).toBe(0);
  expect(skippedCov.stdout).toContain('coverage skipped (--no-coverage)');
  expect(skippedCov.stdout).toContain('tdeck: PASSED   exit 0');
  expect(readValidReport(projectDir).suites[0].coverage.status).toBe('skipped');
});

test('warnings respect failOnWarnings false vs true and TDECK_REPORTER selects github output', async () => {
  const scratch = projects.create();
  const xml = path.join(scratch, 'warn.xml');
  const cov = path.join(scratch, 'cov.json');
  const makeConfig = (failOnWarnings: boolean) => ({
    failOnWarnings: failOnWarnings,
    suites: {
      ui: {
        runner: 'Stub',
        command: stubCommand([
          '--junit',
          xml,
          '--junit-xml',
          WARNING_XML,
          '--coverage',
          cov,
          '--coverage-fixture',
          fixture('istanbul-summary.json'),
        ]),
        results: { format: 'junit', path: xml },
        coverage: { format: 'istanbul-summary', path: cov },
        warnings: [
          {
            label: 'React act(...) not wrapped',
            pattern: 'not wrapped in act\\(',
          },
        ],
      },
    },
  });

  const passDir = projects.create(makeConfig(false));
  const passOut = await runCli({
    cwd: passDir,
    env: { TDECK_REPORTER: 'github' },
  });
  expect(passOut.exitCode).toBe(0);
  expect(passOut.stdout).toContain(
    '::warning file=src/view.test.tsx,title=ui::',
  );
  expect(passOut.stdout).toContain('::group::Details');
  expect(passOut.stdout).toContain('tdeck: PASSED WITH WARNINGS   exit 0');

  const failDir = projects.create(makeConfig(true));
  const failOut = await runCli({ cwd: failDir });
  expect(failOut.exitCode).toBe(1);
  expect(failOut.stdout).toContain('tdeck: FAILED ON WARNINGS   exit 1');
  expect(readValidReport(failDir).verdict).toEqual({
    label: 'FAILED ON WARNINGS',
    exitCode: 1,
  });
});
