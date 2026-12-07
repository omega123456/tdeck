import { spawn } from 'node:child_process';
import process from 'node:process';

export const TERMINATION_GRACE_MS = 5_000;

const WINDOWS = 'win32';
const TASKKILL = 'taskkill';

export interface TreeSignals {
  terminate(pid: number): void;
  kill(pid: number): void;
}

function signalGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch {
    return;
  }
}

export const posixTreeSignals: TreeSignals = {
  terminate: (pid) => signalGroup(pid, 'SIGTERM'),
  kill: (pid) => signalGroup(pid, 'SIGKILL'),
};

export type CommandRunner = (command: string, args: readonly string[]) => void;

const runDetached: CommandRunner = (command, args) => {
  const child = spawn(command, args, {
    stdio: 'ignore',
    windowsHide: true,
    detached: true,
  });
  child.on('error', () => undefined);
  child.unref();
};

const runArgv = (run: CommandRunner, argv: readonly string[]): void => {
  const [command, ...args] = argv;
  run(command, args);
};

export interface ContainerSignalCommands {
  readonly terminate: readonly string[] | null;
  readonly kill: readonly string[] | null;
}

export const containerTreeSignals = (
  host: TreeSignals,
  commands: ContainerSignalCommands,
  run: CommandRunner = runDetached,
): TreeSignals => ({
  terminate: (pid) => {
    if (commands.terminate === null) {
      host.terminate(pid);
      return;
    }
    runArgv(run, commands.terminate);
  },
  kill: (pid) => {
    if (commands.kill !== null) runArgv(run, commands.kill);
    host.kill(pid);
  },
});

export const windowsTreeSignals = (
  run: CommandRunner = runDetached,
): TreeSignals => ({
  terminate: (pid) => run(TASKKILL, ['/pid', String(pid), '/T']),
  kill: (pid) => run(TASKKILL, ['/pid', String(pid), '/T', '/F']),
});

export const treeSignalsFor = (platform: NodeJS.Platform): TreeSignals =>
  platform === WINDOWS ? windowsTreeSignals() : posixTreeSignals;

export const spawnsDetached = (platform: NodeJS.Platform): boolean =>
  platform !== WINDOWS;

export interface TreeOptions {
  readonly signals: TreeSignals;
  readonly graceMs: number;
}

export class ProcessTree {
  readonly #pid: number;
  readonly #options: TreeOptions;
  #killTimer: NodeJS.Timeout | null = null;

  constructor(pid: number, options: TreeOptions) {
    this.#pid = pid;
    this.#options = options;
  }

  terminate(): void {
    if (this.#killTimer !== null) return;
    this.#options.signals.terminate(this.#pid);
    this.#killTimer = setTimeout(() => this.kill(), this.#options.graceMs);
    this.#killTimer.unref();
  }

  kill(): void {
    this.settle();
    this.#options.signals.kill(this.#pid);
  }

  settle(): void {
    if (this.#killTimer === null) return;
    clearTimeout(this.#killTimer);
  }
}

export class LiveProcesses {
  readonly #trees = new Set<ProcessTree>();

  add(tree: ProcessTree): void {
    this.#trees.add(tree);
  }

  remove(tree: ProcessTree): void {
    this.#trees.delete(tree);
  }

  forceKillAll(): void {
    this.#trees.forEach((tree) => tree.kill());
  }

  get size(): number {
    return this.#trees.size;
  }
}
