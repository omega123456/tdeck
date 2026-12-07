import { array, optional } from 'valibot';
import type {
  ContainerInvocation,
  ContainerMount,
  ContainerRuntimeContext,
  ContainerSignal,
  ContainerTarget,
  HostCommand,
} from '../../plugins/container-contracts.ts';
import { composeServiceFrom, type ComposeService } from '../compose-config.ts';
import { EngineOption, NameOption, successfulOutput } from './shared.ts';

const ALL_PROFILES = '*';

export const composeProjectEntries = {
  service: NameOption,
  files: optional(array(NameOption), []),
  project: optional(NameOption),
  profiles: optional(array(NameOption)),
  engine: EngineOption,
};

export interface ComposeProjectOptions {
  readonly service: string;
  readonly files: readonly string[];
  readonly project?: string;
  readonly profiles?: readonly string[];
  readonly engine: readonly string[];
}

const fileFlags = (files: readonly string[]): string[] =>
  files.flatMap((file) => ['--file', file]);

const projectFlags = (project: string | undefined): string[] =>
  project === undefined ? [] : ['--project-name', project];

const profileFlags = (profiles: readonly string[]): string[] =>
  profiles.flatMap((profile) => ['--profile', profile]);

export const composeArguments = (
  options: ComposeProjectOptions,
  profiles: readonly string[],
): string[] => [
  ...options.engine,
  'compose',
  ...fileFlags(options.files),
  ...projectFlags(options.project),
  ...profileFlags(profiles),
];

export async function discoverComposeService(
  context: ContainerRuntimeContext<ComposeProjectOptions>,
): Promise<ComposeService> {
  const captured = await context.capture({
    argv: [
      ...composeArguments(context.options, [ALL_PROFILES]),
      'config',
      '--format',
      'json',
    ],
    cwd: context.projectRoot,
  });
  return composeServiceFrom(
    successfulOutput(captured, 'docker compose config'),
    context.options.service,
  );
}

export abstract class ComposeTarget<
  TOptions extends ComposeProjectOptions,
> implements ContainerTarget {
  readonly mounts: readonly ContainerMount[];
  readonly shadowed: readonly string[];
  protected readonly options: TOptions;
  protected readonly compose: readonly string[];

  constructor(options: TOptions, service: ComposeService) {
    this.options = options;
    this.mounts = service.mounts;
    this.shadowed = service.shadowed;
    this.compose = composeArguments(
      options,
      options.profiles ?? service.profiles,
    );
  }

  abstract command(invocation: ContainerInvocation): HostCommand;

  abstract signal(
    invocation: ContainerInvocation,
    signal: ContainerSignal,
  ): readonly string[] | null;
}
