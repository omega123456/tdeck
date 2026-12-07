import { array, minLength, optional, pipe, string } from 'valibot';
import {
  ContainerSetupError,
  ContainerSignal,
  type CapturedOutput,
  type ContainerInvocation,
} from '../../plugins/container-contracts.ts';
import type { Environment } from '../../plugins/contracts.ts';

const DEFAULT_ENGINE: readonly string[] = ['docker'];
const NO_EXTRA_ARGUMENTS: readonly string[] = [];
const ENV_FLAG = '-e';
const SHELL = 'sh';
const SHELL_COMMAND_FLAG = '-c';
const SHIM_NAME = 'tdeck-shim';
const PID_FILE_DIRECTORY = '/tmp';

export const NameOption = pipe(string(), minLength(1));

export const EngineOption = optional(
  pipe(array(NameOption), minLength(1)),
  DEFAULT_ENGINE,
);

export const ExtraArgumentsOption = optional(
  array(string()),
  NO_EXTRA_ARGUMENTS,
);

export const envFlags = (env: Environment): string[] =>
  Object.keys(env).flatMap((name) => [ENV_FLAG, name]);

const pidFileOf = (invocation: ContainerInvocation): string =>
  `${PID_FILE_DIRECTORY}/${invocation.name}.pid`;

export const pidRecordingArgv = (invocation: ContainerInvocation): string[] => [
  SHELL,
  SHELL_COMMAND_FLAG,
  `echo $$ > ${pidFileOf(invocation)}; exec "$@"`,
  SHIM_NAME,
  ...invocation.argv,
];

export const pidSignalArgv = (
  invocation: ContainerInvocation,
  signal: ContainerSignal,
): string[] => [
  SHELL,
  SHELL_COMMAND_FLAG,
  `kill -s ${signal} "$(cat ${pidFileOf(invocation)})"`,
];

type NamedContainerSignal = (
  engine: readonly string[],
  name: string,
) => string[];

const NAMED_CONTAINER_SIGNALS: Readonly<
  Record<ContainerSignal, NamedContainerSignal>
> = {
  [ContainerSignal.terminate]: (engine, name) => [
    ...engine,
    'kill',
    '--signal',
    ContainerSignal.terminate,
    name,
  ],
  [ContainerSignal.kill]: (engine, name) => [...engine, 'rm', '--force', name],
};

export interface NamedContainer {
  readonly engine: readonly string[];
  readonly name: string;
}

export const namedContainerSignal = (
  container: NamedContainer,
  signal: ContainerSignal,
): string[] =>
  NAMED_CONTAINER_SIGNALS[signal](container.engine, container.name);

export function successfulOutput(
  captured: CapturedOutput,
  description: string,
): string {
  if (captured.exitCode === 0) return captured.stdout;
  const reason =
    captured.stderr.trim() || `exited with code ${captured.exitCode}`;
  throw new ContainerSetupError(`${description} failed: ${reason}`);
}
