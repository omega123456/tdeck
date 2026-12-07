import process from 'node:process';
import type { ResolvedContainer, SuiteStep } from '../config/resolved.ts';
import {
  containerInvocation,
  containerRunName,
} from '../containers/invocation.ts';
import type { ContainerSessions } from '../containers/sessions.ts';
import {
  ContainerSetupError,
  ContainerSignal,
  type ContainerInvocation,
  type ContainerTarget,
} from '../plugins/container-contracts.ts';
import {
  argvCommand,
  CommandKind,
  type ArgvCommand,
  type ShellCommand,
} from '../plugins/contracts.ts';
import {
  MissingBinaryError,
  resolvePackageBinary,
} from '../presets/node-bin.ts';
import type { ProcessStep } from './process.ts';
import {
  containerTreeSignals,
  type ContainerSignalCommands,
  type TreeOptions,
} from './process-tree.ts';

export interface StepLaunch {
  readonly process: ProcessStep;
  readonly tree: TreeOptions;
}

export interface LaunchContext {
  readonly suiteKey: string;
  readonly projectRoot: string;
  readonly tree: TreeOptions;
  readonly containers: ContainerSessions;
}

function hostCommand(step: SuiteStep): ArgvCommand | ShellCommand {
  if (step.command.kind !== CommandKind.packageBinary) return step.command;
  return resolvePackageBinary(step.command, step.cwd);
}

const hostLaunch = (step: SuiteStep, context: LaunchContext): StepLaunch => ({
  process: { command: hostCommand(step), cwd: step.cwd, env: step.env },
  tree: context.tree,
});

const signalCommands = (
  target: ContainerTarget,
  invocation: ContainerInvocation,
): ContainerSignalCommands => ({
  terminate: target.signal(invocation, ContainerSignal.terminate),
  kill: target.signal(invocation, ContainerSignal.kill),
});

async function containerLaunch(
  step: SuiteStep,
  container: ResolvedContainer,
  context: LaunchContext,
): Promise<StepLaunch> {
  const prepared = await context.containers.prepare(container);
  const invocation = containerInvocation({
    step: step,
    prepared: prepared,
    hostEnv: process.env,
    name: containerRunName(context.suiteKey),
  });
  const host = prepared.target.command(invocation);
  return {
    process: {
      command: argvCommand(host.argv),
      cwd: context.projectRoot,
      env: host.env,
    },
    tree: {
      ...context.tree,
      signals: containerTreeSignals(
        context.tree.signals,
        signalCommands(prepared.target, invocation),
      ),
    },
  };
}

export function launchFor(
  step: SuiteStep,
  context: LaunchContext,
): Promise<StepLaunch> {
  if (step.container === null) {
    return Promise.resolve(hostLaunch(step, context));
  }
  return containerLaunch(step, step.container, context);
}

export const isSetupError = (error: unknown): error is Error =>
  error instanceof MissingBinaryError || error instanceof ContainerSetupError;
