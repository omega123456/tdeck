import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import {
  FAILING_XML,
  PARTIAL_XML,
  PASSING_XML,
  readValidReport,
  runCli,
  stubCommand,
  TempProjects,
  waitUntilExited,
} from './harness.ts';

const projects = new TempProjects();
const TWO_PASSED = 2;
const FOUR_SUITES = 4;

afterEach(() => projects.cleanup());

const timelineOf = (file: string): string[] =>
  readFileSync(file, 'utf8').trim().split('\n');

function sequentialProject(timelineFile: string): string {
  const dir = projects.create();
  const firstXml = path.join(dir, 'out', 'first.xml');
  const secondXml = path.join(dir, 'out', 'second.xml');
  return projects.create({
    title: 'seq-demo',
    concurrency: 1,
    suites: {
      first: {
        runner: 'Stub',
        command: stubCommand([
          '--junit',
          firstXml,
          '--junit-xml',
          PASSING_XML,
          '--marker',
          '--log',
          'hello from first',
          '--record-file',
          timelineFile,
          '--label',
          'first',
        ]),
        results: { format: 'junit', path: firstXml },
        progress: 'marker',
      },
      second: {
        runner: 'Stub',
        command: stubCommand([
          '--junit',
          secondXml,
          '--junit-xml',
          PASSING_XML,
          '--record-file',
          timelineFile,
          '--label',
          'second',
        ]),
        results: { format: 'junit', path: secondXml },
      },
    },
  });
}

test('sequential run executes in config order, strips progress markers from logs, and writes valid report', async () => {
  const scratch = projects.create();
  const timelineFile = path.join(scratch, 'timeline.txt');
  const projectDir = sequentialProject(timelineFile);

  const output = await runCli({ cwd: projectDir });

  expect(output.exitCode).toBe(0);
  expect(output.stdout).toContain('tdeck: start');
  expect(output.stdout).toContain('first (Stub): passed, 1 passed');
  expect(output.stdout).toContain('second (Stub): passed, 1 passed');
  expect(output.stdout).toContain('tdeck: PASSED   exit 0');
  expect(timelineOf(timelineFile)).toEqual([
    'start:first',
    'end:first',
    'start:second',
    'end:second',
  ]);
  const firstLog = readFileSync(
    path.join(projectDir, 'test-results', 'logs', 'first.log'),
    'utf8',
  );
  expect(firstLog).toContain('hello from first');
  expect(firstLog).toContain('normal output before marker');
  expect(firstLog).not.toContain('@@tdeck-progress');
  const report = readValidReport(projectDir);
  expect(report.title).toBe('seq-demo');
  expect(report.verdict).toEqual({ label: 'PASSED', exitCode: 0 });
  expect(report.suites.map((suite) => suite.key)).toEqual(['first', 'second']);
});

test('parallel run with exclusive suite runs concurrent suites together and isolates the exclusive suite', async () => {
  const dir = projects.create();
  const timelineFile = path.join(dir, 'timeline.txt');
  const suiteFor = (name: string, extraArgs: readonly string[]) => {
    const xml = path.join(dir, `${name}.xml`);
    return {
      runner: 'Stub',
      command: stubCommand([
        '--junit',
        xml,
        '--junit-xml',
        PASSING_XML,
        '--record-file',
        timelineFile,
        '--label',
        name,
        ...extraArgs,
      ]),
      results: { format: 'junit', path: xml },
    };
  };
  const projectDir = projects.create({
    concurrency: 2,
    suites: {
      alpha: suiteFor('alpha', ['--delay', '120']),
      beta: suiteFor('beta', ['--delay', '120']),
      exclusive: {
        ...suiteFor('exclusive', ['--delay', '60']),
        exclusive: true,
      },
      omega: suiteFor('omega', []),
    },
  });

  const output = await runCli({ cwd: projectDir });

  expect(output.exitCode).toBe(0);
  const events = timelineOf(timelineFile);
  expect(events.indexOf('start:beta')).toBeLessThan(
    events.indexOf('end:alpha'),
  );
  expect(events.indexOf('start:exclusive')).toBeGreaterThan(
    events.indexOf('end:alpha'),
  );
  expect(events.indexOf('start:exclusive')).toBeGreaterThan(
    events.indexOf('end:beta'),
  );
  expect(events.indexOf('start:omega')).toBeGreaterThan(
    events.indexOf('end:exclusive'),
  );
  const report = readValidReport(projectDir);
  expect(report.suites).toHaveLength(FOUR_SUITES);
});

function cancelBailProject(pidFile: string): string {
  const dir = projects.create();
  const failXml = path.join(dir, 'fail.xml');
  const slowXml = path.join(dir, 'slow.xml');
  const queuedXml = path.join(dir, 'queued.xml');
  return projects.create({
    concurrency: 2,
    bailMode: 'cancel',
    suites: {
      fast: {
        runner: 'Stub',
        command: stubCommand([
          '--delay',
          '150',
          '--junit',
          failXml,
          '--junit-xml',
          FAILING_XML,
          '--exit',
          '1',
        ]),
        results: { format: 'junit', path: failXml },
      },
      slow: {
        runner: 'Stub',
        command: stubCommand([
          '--junit',
          slowXml,
          '--junit-xml',
          PARTIAL_XML,
          '--write-before-hang',
          '--grandchild-pid',
          pidFile,
          '--hang',
        ]),
        results: { format: 'junit', path: slowXml },
      },
      queued: {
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

test('bail in cancel mode terminates running suite with grandchild, keeps partial counts, and skips queued suite', async () => {
  const scratch = projects.create();
  const pidFile = path.join(scratch, 'grandchild.pid');
  const projectDir = cancelBailProject(pidFile);

  const output = await runCli({ cwd: projectDir, argv: ['--bail'] });

  expect(output.exitCode).toBe(1);
  expect(output.stdout).toContain('slow (Stub): cancelled, 2 passed');
  expect(output.stdout).toContain('queued (Stub): not run, stopped by bail');
  expect(output.stdout).toContain('tdeck: FAILED   exit 1');
  const report = readValidReport(projectDir);
  expect(report.bail).toEqual({
    triggerSuite: 'fast',
    failureCount: 1,
    cancelledCount: 1,
    notRunCount: 1,
  });
  expect(report.suites[1].counts.passed).toBe(TWO_PASSED);
  expect(report.suites[2].notRunReason).toBe('stopped by bail');
  const grandchildPid = Number(readFileSync(pidFile, 'utf8').trim());
  expect(await waitUntilExited(grandchildPid)).toBe(true);
});

test('bail in wait mode lets running suite finish, and --no-bail overrides config bail', async () => {
  const dir = projects.create();
  const failXml = path.join(dir, 'fail.xml');
  const slowXml = path.join(dir, 'slow.xml');
  const queuedXml = path.join(dir, 'queued.xml');
  const projectDir = projects.create({
    concurrency: 2,
    bail: 1,
    bailMode: 'wait',
    suites: {
      fast: {
        runner: 'Stub',
        command: stubCommand([
          '--junit',
          failXml,
          '--junit-xml',
          FAILING_XML,
          '--exit',
          '1',
        ]),
        results: { format: 'junit', path: failXml },
      },
      slow: {
        runner: 'Stub',
        command: stubCommand([
          '--delay',
          '120',
          '--junit',
          slowXml,
          '--junit-xml',
          PASSING_XML,
        ]),
        results: { format: 'junit', path: slowXml },
      },
      queued: {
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

  const waitOut = await runCli({ cwd: projectDir });
  expect(waitOut.exitCode).toBe(1);
  expect(waitOut.stdout).toContain('slow (Stub): passed, 1 passed');
  expect(waitOut.stdout).toContain('queued (Stub): not run, stopped by bail');

  const noBailOut = await runCli({ cwd: projectDir, argv: ['--no-bail'] });
  expect(noBailOut.exitCode).toBe(1);
  expect(noBailOut.stdout).toContain('queued (Stub): passed, 1 passed');
  const report = readValidReport(projectDir);
  expect(report.bail).toBeNull();
});
