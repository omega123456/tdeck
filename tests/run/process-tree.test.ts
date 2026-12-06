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
import { setTimeout as delay } from 'node:timers/promises';
import { afterEach, expect, test, vi } from 'vitest';
import { argvCommand } from '../../src/plugins/contracts.ts';
import { plainLine, type ProgressReader } from '../../src/model/progress.ts';
import { runProcess } from '../../src/run/process.ts';
import {
  LiveProcesses,
  ProcessTree,
  spawnsDetached,
  treeSignalsFor,
  windowsTreeSignals,
} from '../../src/run/process-tree.ts';
import { SuiteLog } from '../../src/run/suite-log.ts';

const GRACE_MS = 50;
const SHORT_POLL_MS = 20;
const MAX_WAIT_ATTEMPTS = 100;
const SAMPLE_PID = 4321;

const tempDirs: string[] = [];

afterEach(() => {
  vi.useRealTimers();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tdeck-tree-'));
  tempDirs.push(dir);
  return dir;
}

const noopReader: ProgressReader = { read: plainLine };

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function readNonEmptyFile(file: string): string | null {
  if (!existsSync(file)) return null;
  const content = readFileSync(file, 'utf8').trim();
  return content.length > 0 ? content : null;
}

async function waitForFile(file: string): Promise<string> {
  for (let attempt = 0; attempt < MAX_WAIT_ATTEMPTS; attempt += 1) {
    const content = readNonEmptyFile(file);
    if (content !== null) return content;
    await delay(SHORT_POLL_MS);
  }
  throw new Error(`timed out waiting for ${file}`);
}

async function waitUntilGone(pid: number): Promise<boolean> {
  for (let attempt = 0; attempt < MAX_WAIT_ATTEMPTS; attempt += 1) {
    if (!isProcessAlive(pid)) return true;
    await delay(SHORT_POLL_MS);
  }
  return !isProcessAlive(pid);
}

test('ProcessTree sends terminate, escalates to kill after grace period, and cancels timer on settle', () => {
  vi.useFakeTimers();
  const terminated: number[] = [];
  const killed: number[] = [];
  const tree = new ProcessTree(SAMPLE_PID, {
    signals: {
      terminate: (pid) => terminated.push(pid),
      kill: (pid) => killed.push(pid),
    },
    graceMs: GRACE_MS,
  });
  tree.terminate();
  tree.terminate();
  expect(terminated).toEqual([SAMPLE_PID]);
  expect(killed).toEqual([]);
  vi.advanceTimersByTime(GRACE_MS);
  expect(killed).toEqual([SAMPLE_PID]);

  const settledKilled: number[] = [];
  const settledTree = new ProcessTree(SAMPLE_PID, {
    signals: {
      terminate: () => undefined,
      kill: (pid) => settledKilled.push(pid),
    },
    graceMs: GRACE_MS,
  });
  settledTree.terminate();
  settledTree.settle();
  vi.advanceTimersByTime(GRACE_MS);
  expect(settledKilled).toEqual([]);
});

test('windowsTreeSignals invokes taskkill /T then /T /F and LiveProcesses force-kills tracked trees', () => {
  const calls: { command: string; args: readonly string[] }[] = [];
  const signals = windowsTreeSignals((command, args) =>
    calls.push({ command: command, args: args }),
  );
  signals.terminate(SAMPLE_PID);
  signals.kill(SAMPLE_PID);
  expect(calls).toEqual([
    { command: 'taskkill', args: ['/pid', '4321', '/T'] },
    { command: 'taskkill', args: ['/pid', '4321', '/T', '/F'] },
  ]);
  expect(spawnsDetached('win32')).toBe(false);
  expect(spawnsDetached('linux')).toBe(true);

  const killed: number[] = [];
  const live = new LiveProcesses();
  const tree = new ProcessTree(SAMPLE_PID, {
    signals: { terminate: () => undefined, kill: (pid) => killed.push(pid) },
    graceMs: GRACE_MS,
  });
  live.add(tree);
  expect(live.size).toBe(1);
  live.forceKillAll();
  expect(killed).toEqual([SAMPLE_PID]);
  live.remove(tree);
  expect(live.size).toBe(0);
});

test('aborting runProcess terminates the entire process tree including grandchildren', async () => {
  const dir = tempDir();
  const pidFile = path.join(dir, 'grandchild.pid');
  const script = path.join(dir, 'parent.mjs');
  writeFileSync(
    script,
    [
      "import { spawn } from 'node:child_process';",
      "import { writeFileSync } from 'node:fs';",
      'const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });',
      'writeFileSync(process.argv[2], String(child.pid));',
      'setInterval(() => {}, 1000);',
    ].join('\n'),
  );
  const controller = new AbortController();
  const log = SuiteLog.open(path.join(dir, 'tree.log'));
  const running = runProcess(
    {
      command: argvCommand([process.execPath, script, pidFile]),
      cwd: dir,
      env: {},
    },
    {
      log: log,
      progress: noopReader,
      signal: controller.signal,
      processes: new LiveProcesses(),
      tree: { signals: treeSignalsFor(process.platform), graceMs: GRACE_MS },
      platform: process.platform,
      onReading: () => undefined,
    },
  );
  const grandchildPid = Number(await waitForFile(pidFile));
  expect(isProcessAlive(grandchildPid)).toBe(true);
  controller.abort('cancelled');
  await running;
  await log.close();
  expect(await waitUntilGone(grandchildPid)).toBe(true);
});
