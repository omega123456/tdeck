import { optional, pipe, regex, strictObject, type InferOutput } from 'valibot';
import {
  defineContainerRuntime,
  type ContainerInvocation,
  type ContainerMount,
  type ContainerSignal,
  type ContainerTarget,
  type HostCommand,
  type HostUser,
} from '../../plugins/container-contracts.ts';
import {
  EngineOption,
  envFlags,
  ExtraArgumentsOption,
  NameOption,
  namedContainerSignal,
} from './shared.ts';

export const DOCKER_RUN_RUNTIME = 'docker';

const DEFAULT_MOUNT_POINT = '/workspace';
const HOST_USER = 'host';
const IMAGE_USER = 'image';
const ABSOLUTE_CONTAINER_PATH = /^\//;

const DockerRunOptions = strictObject({
  image: NameOption,
  mountAt: optional(
    pipe(NameOption, regex(ABSOLUTE_CONTAINER_PATH)),
    DEFAULT_MOUNT_POINT,
  ),
  user: optional(NameOption, HOST_USER),
  runArgs: ExtraArgumentsOption,
  engine: EngineOption,
});

type DockerRunOptions = InferOutput<typeof DockerRunOptions>;

const hostUserFlags = (hostUser: HostUser | null): string[] =>
  hostUser === null ? [] : ['--user', `${hostUser.uid}:${hostUser.gid}`];

const USER_FLAGS: Readonly<
  Record<string, (hostUser: HostUser | null) => string[]>
> = {
  [HOST_USER]: hostUserFlags,
  [IMAGE_USER]: () => [],
};

function userFlags(user: string, hostUser: HostUser | null): string[] {
  const named = USER_FLAGS[user];
  if (named !== undefined) return named(hostUser);
  return ['--user', user];
}

interface DockerRunSetup {
  readonly options: DockerRunOptions;
  readonly projectRoot: string;
  readonly hostUser: HostUser | null;
}

class DockerRunTarget implements ContainerTarget {
  readonly mounts: readonly ContainerMount[];
  readonly shadowed: readonly string[] = [];
  readonly #setup: DockerRunSetup;

  constructor(setup: DockerRunSetup) {
    this.#setup = setup;
    this.mounts = [
      { host: setup.projectRoot, container: setup.options.mountAt },
    ];
  }

  command(invocation: ContainerInvocation): HostCommand {
    const { options, projectRoot, hostUser } = this.#setup;
    return {
      argv: [
        ...options.engine,
        'run',
        '--rm',
        '--name',
        invocation.name,
        '--volume',
        `${projectRoot}:${options.mountAt}`,
        '--workdir',
        invocation.workdir,
        ...userFlags(options.user, hostUser),
        ...envFlags(invocation.env),
        ...options.runArgs,
        options.image,
        ...invocation.argv,
      ],
      env: invocation.env,
    };
  }

  signal(invocation: ContainerInvocation, signal: ContainerSignal): string[] {
    return namedContainerSignal(
      { engine: this.#setup.options.engine, name: invocation.name },
      signal,
    );
  }
}

export const dockerRunRuntime = defineContainerRuntime({
  name: DOCKER_RUN_RUNTIME,
  optionsSchema: DockerRunOptions,
  prepare: (context) =>
    Promise.resolve(
      new DockerRunTarget({
        options: context.options,
        projectRoot: context.projectRoot,
        hostUser: context.hostUser,
      }),
    ),
});
