import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, expect, test } from 'vitest';
import type { ProgressReading } from '../../src/model/progress.ts';
import { argvCommand, shellCommand } from '../../src/plugins/contracts.ts';
import { MarkerProgressReader } from '../../src/progress/marker.ts';
import {
  COMMAND_NOT_FOUND_EXIT_CODE,
  runProcess,
} from '../../src/run/process.ts';
import {
  LiveProcesses,
  TERMINATION_GRACE_MS,
  treeSignalsFor,
} from '../../src/run/process-tree.ts';
import { SuiteLog } from '../../src/run/suite-log.ts';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tdeck-proc-'));
  tempDirs.push(dir);
  return dir;
}

const makeContext = (
  log: SuiteLog,
  readings: ProgressReading[],
  signal = new AbortController().signal,
) => ({
  log: log,
  progress: new MarkerProgressReader(),
  signal: signal,
  processes: new LiveProcesses(),
  tree: {
    signals: treeSignalsFor(process.platform),
    graceMs: TERMINATION_GRACE_MS,
  },
  platform: process.platform,
  onReading: (reading: ProgressReading) => readings.push(reading),
});

test('runProcess executes argv commands with env and cwd, strips progress markers, and writes logs', async () => {
  const dir = tempDir();
  const logFile = path.join(dir, 'logs', 'unit.log');
  const log = SuiteLog.open(logFile);
  const readings: ProgressReading[] = [];
  const code = [
    'console.log("cwd=" + process.cwd());',
    'console.log("val=" + process.env.CUSTOM_FLAG);',
    'console.log(\'@@tdeck-progress {"done":1,"total":2}\');',
    'console.log(\'inline text @@tdeck-progress {"done":2,"total":2}\');',
    'console.error("stderr line");',
  ].join('');
  const exitCode = await runProcess(
    {
      command: argvCommand([process.execPath, '-e', code]),
      cwd: dir,
      env: { CUSTOM_FLAG: 'hello' },
    },
    makeContext(log, readings),
  );
  await log.close();
  expect(exitCode).toBe(0);
  expect(readings).toEqual([
    { kind: 'count', done: 1, total: 2, file: null },
    { kind: 'count', done: 2, total: 2, file: null },
  ]);
  const outputLines = readFileSync(logFile, 'utf8')
    .trimEnd()
    .split('\n')
    .slice(1);
  expect(outputLines).toEqual([
    `cwd=${realpathSync(dir)}`,
    'val=hello',
    'inline text ',
    'stderr line',
  ]);
});

test('runProcess executes shell string commands and returns 127 when an argv binary is missing', async () => {
  const dir = tempDir();
  const shellLog = SuiteLog.open(path.join(dir, 'shell.log'));
  const shellExit = await runProcess(
    {
      command: shellCommand('echo shell-ran'),
      cwd: dir,
      env: {},
    },
    makeContext(shellLog, []),
  );
  await shellLog.close();
  expect(shellExit).toBe(0);
  expect(readFileSync(path.join(dir, 'shell.log'), 'utf8')).toContain(
    'shell-ran',
  );

  const missingLog = SuiteLog.open(path.join(dir, 'missing.log'));
  const missingExit = await runProcess(
    {
      command: argvCommand(['definitely-not-a-real-binary-tdeck-test']),
      cwd: dir,
      env: {},
    },
    makeContext(missingLog, []),
  );
  await missingLog.close();
  expect(missingExit).toBe(COMMAND_NOT_FOUND_EXIT_CODE);
});
