import { randomBytes } from 'node:crypto';
import type { SuiteStep } from '../config/resolved.ts';
import {
  ContainerSetupError,
  type ContainerInvocation,
} from '../plugins/container-contracts.ts';
import {
  CommandKind,
  type Environment,
  type StepCommand,
} from '../plugins/contracts.ts';
import type { PathMap } from './path-map.ts';
import type { PreparedContainer } from './sessions.ts';

const NAME_PREFIX = 'tdeck';
const NAME_SUFFIX_BYTES = 4;
const HEX = 'hex';
const SHELL = 'sh';
const SHELL_COMMAND_FLAG = '-c';
const PACKAGE_RUNNER = 'npx';
const NO_INSTALL_FLAG = '--no';

export type HostEnvironment = Readonly<Record<string, string | undefined>>;

export const containerRunName = (suiteKey: string): string =>
  `${NAME_PREFIX}-${suiteKey}-${randomBytes(NAME_SUFFIX_BYTES).toString(HEX)}`;

function innerArgv(command: StepCommand): readonly string[] {
  if (command.kind === CommandKind.shell) {
    return [SHELL, SHELL_COMMAND_FLAG, command.line];
  }
  if (command.kind === CommandKind.packageBinary) {
    return [PACKAGE_RUNNER, NO_INSTALL_FLAG, command.binary, ...command.args];
  }
  return command.argv;
}

function passedEnv(
  names: readonly string[],
  hostEnv: HostEnvironment,
): Environment {
  return Object.fromEntries(
    names.flatMap((name) => {
      const value = hostEnv[name];
      return value === undefined ? [] : [[name, value]];
    }),
  );
}

const rewrittenEnv = (env: Environment, paths: PathMap): Environment =>
  Object.fromEntries(
    Object.entries(env).map(([name, value]) => [
      name,
      paths.rewriteText(value),
    ]),
  );

export interface InvocationRequest {
  readonly step: SuiteStep;
  readonly prepared: PreparedContainer;
  readonly hostEnv: HostEnvironment;
  readonly name: string;
}

export function containerInvocation(
  request: InvocationRequest,
): ContainerInvocation {
  const { step, prepared } = request;
  const workdir = prepared.paths.toContainer(step.cwd);
  if (workdir === null) {
    throw new ContainerSetupError(
      `container "${prepared.container.name}": ${step.cwd} is not visible inside the container; mount it or list it under mounts:`,
    );
  }
  return {
    name: request.name,
    argv: innerArgv(step.command).map(prepared.paths.rewriteText),
    workdir: workdir,
    env: {
      ...passedEnv(prepared.container.passEnv, request.hostEnv),
      ...rewrittenEnv(step.env, prepared.paths),
    },
  };
}
