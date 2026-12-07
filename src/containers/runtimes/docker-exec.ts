import {
  array,
  looseObject,
  parse,
  strictObject,
  string,
  type InferOutput,
} from 'valibot';
import {
  defineContainerRuntime,
  type ContainerInvocation,
  type ContainerMount,
  type ContainerRuntimeContext,
  type ContainerSignal,
  type ContainerTarget,
  type HostCommand,
} from '../../plugins/container-contracts.ts';
import {
  EngineOption,
  envFlags,
  ExtraArgumentsOption,
  NameOption,
  pidRecordingArgv,
  pidSignalArgv,
  successfulOutput,
} from './shared.ts';

export const DOCKER_EXEC_RUNTIME = 'docker-exec';

const BIND_MOUNT = 'bind';
const MOUNTS_FORMAT = '{{json .Mounts}}';

const DockerExecOptions = strictObject({
  container: NameOption,
  execArgs: ExtraArgumentsOption,
  engine: EngineOption,
});

type DockerExecOptions = InferOutput<typeof DockerExecOptions>;

const InspectMountsSchema = array(
  looseObject({ Type: string(), Source: string(), Destination: string() }),
);

type InspectMount = InferOutput<typeof InspectMountsSchema>[number];

const isBindMount = (mount: InspectMount): boolean => mount.Type === BIND_MOUNT;

interface InspectedMounts {
  readonly mounts: readonly ContainerMount[];
  readonly shadowed: readonly string[];
}

export function inspectedMountsFrom(inspectJson: string): InspectedMounts {
  const entries = parse(InspectMountsSchema, JSON.parse(inspectJson));
  return {
    mounts: entries
      .filter(isBindMount)
      .map((mount) => ({ host: mount.Source, container: mount.Destination })),
    shadowed: entries
      .filter((mount) => !isBindMount(mount))
      .map((mount) => mount.Destination),
  };
}

async function inspectMounts(
  context: ContainerRuntimeContext<DockerExecOptions>,
): Promise<InspectedMounts> {
  const captured = await context.capture({
    argv: [
      ...context.options.engine,
      'inspect',
      '--format',
      MOUNTS_FORMAT,
      context.options.container,
    ],
    cwd: context.projectRoot,
  });
  return inspectedMountsFrom(successfulOutput(captured, 'docker inspect'));
}

class DockerExecTarget implements ContainerTarget {
  readonly mounts: readonly ContainerMount[];
  readonly shadowed: readonly string[];
  readonly #options: DockerExecOptions;

  constructor(options: DockerExecOptions, inspected: InspectedMounts) {
    this.#options = options;
    this.mounts = inspected.mounts;
    this.shadowed = inspected.shadowed;
  }

  command(invocation: ContainerInvocation): HostCommand {
    return {
      argv: [
        ...this.#options.engine,
        'exec',
        '--workdir',
        invocation.workdir,
        ...envFlags(invocation.env),
        ...this.#options.execArgs,
        this.#options.container,
        ...pidRecordingArgv(invocation),
      ],
      env: invocation.env,
    };
  }

  signal(invocation: ContainerInvocation, signal: ContainerSignal): string[] {
    return [
      ...this.#options.engine,
      'exec',
      this.#options.container,
      ...pidSignalArgv(invocation, signal),
    ];
  }
}

export const dockerExecRuntime = defineContainerRuntime({
  name: DOCKER_EXEC_RUNTIME,
  optionsSchema: DockerExecOptions,
  prepare: async (context) =>
    new DockerExecTarget(context.options, await inspectMounts(context)),
});
