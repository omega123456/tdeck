import {
  spawn,
  type ChildProcess,
  type SpawnOptions,
} from 'node:child_process';
import process from 'node:process';
import { createInterface } from 'node:readline';
import type { Readable } from 'node:stream';
import type { ProgressReader, ProgressReading } from '../model/progress.ts';
import {
  CommandKind,
  type ArgvCommand,
  type Environment,
  type ShellCommand,
} from '../plugins/contracts.ts';
import {
  LiveProcesses,
  ProcessTree,
  spawnsDetached,
  type TreeOptions,
} from './process-tree.ts';
import type { SuiteLog } from './suite-log.ts';

export const SIGNALLED_EXIT_CODE = 1;
export const COMMAND_NOT_FOUND_EXIT_CODE = 127;

const SPACE = ' ';
const PROMPT = '$ ';

export type ExecutableCommand = ArgvCommand | ShellCommand;

export interface ProcessStep {
  readonly command: ExecutableCommand;
  readonly cwd: string;
  readonly env: Environment;
}

export interface ProcessContext {
  readonly log: SuiteLog;
  readonly progress: ProgressReader;
  readonly signal: AbortSignal;
  readonly processes: LiveProcesses;
  readonly tree: TreeOptions;
  readonly platform: NodeJS.Platform;
  onReading(reading: ProgressReading): void;
}

export const commandText = (command: ExecutableCommand): string =>
  command.kind === CommandKind.argv ? command.argv.join(SPACE) : command.line;

const isMarkerOnly = (text: string, reading: ProgressReading | null): boolean =>
  reading !== null && text.trim().length === 0;

function handleLine(line: string, context: ProcessContext): void {
  const read = context.progress.read(line);
  if (read.reading !== null) context.onReading(read.reading);
  if (isMarkerOnly(read.text, read.reading)) return;
  context.log.writeLine(read.text);
}

function followLines(stream: Readable, context: ProcessContext): void {
  const lines = createInterface({ input: stream, crlfDelay: Infinity });
  lines.on('line', (line) => handleLine(line, context));
}

function spawnStep(step: ProcessStep, platform: NodeJS.Platform): ChildProcess {
  const options: SpawnOptions = {
    cwd: step.cwd,
    env: { ...process.env, ...step.env },
    detached: spawnsDetached(platform),
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  };
  if (step.command.kind === CommandKind.shell) {
    return spawn(step.command.line, { ...options, shell: true });
  }
  const [executable, ...args] = step.command.argv;
  return spawn(executable, args, options);
}

function watchAbort(tree: ProcessTree, signal: AbortSignal): () => void {
  const terminate = () => tree.terminate();
  if (signal.aborted) terminate();
  signal.addEventListener('abort', terminate, { once: true });
  return () => signal.removeEventListener('abort', terminate);
}

function awaitExit(
  child: ChildProcess,
  context: ProcessContext,
): Promise<number> {
  return new Promise((resolve) => {
    child.on('error', (error) => {
      context.log.writeLine(error.message);
      resolve(COMMAND_NOT_FOUND_EXIT_CODE);
    });
    child.on('close', (code) => resolve(code ?? SIGNALLED_EXIT_CODE));
  });
}

export async function runProcess(
  step: ProcessStep,
  context: ProcessContext,
): Promise<number> {
  context.log.writeLine(`${PROMPT}${commandText(step.command)}`);
  const child = spawnStep(step, context.platform);
  const exited = awaitExit(child, context);
  if (child.pid === undefined) return exited;
  const tree = new ProcessTree(child.pid, context.tree);
  context.processes.add(tree);
  const stopWatching = watchAbort(tree, context.signal);
  if (child.stdout !== null) followLines(child.stdout, context);
  if (child.stderr !== null) followLines(child.stderr, context);
  const exitCode = await exited;
  stopWatching();
  tree.settle();
  context.processes.remove(tree);
  return exitCode;
}
