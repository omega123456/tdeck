import { boolean, optional, strictObject, type InferOutput } from 'valibot';
import {
  defineContainerRuntime,
  type ContainerInvocation,
  type ContainerSignal,
  type HostCommand,
} from '../../plugins/container-contracts.ts';
import {
  ComposeTarget,
  composeProjectEntries,
  discoverComposeService,
} from './compose-base.ts';
import {
  envFlags,
  ExtraArgumentsOption,
  namedContainerSignal,
} from './shared.ts';

export const COMPOSE_RUNTIME = 'compose';

const ComposeRunOptions = strictObject({
  ...composeProjectEntries,
  deps: optional(boolean(), false),
  runArgs: ExtraArgumentsOption,
});

type ComposeRunOptions = InferOutput<typeof ComposeRunOptions>;

class ComposeRunTarget extends ComposeTarget<ComposeRunOptions> {
  command(invocation: ContainerInvocation): HostCommand {
    const dependencyFlags = this.options.deps ? [] : ['--no-deps'];
    return {
      argv: [
        ...this.compose,
        'run',
        '--rm',
        '-T',
        '--name',
        invocation.name,
        ...dependencyFlags,
        '--workdir',
        invocation.workdir,
        ...envFlags(invocation.env),
        ...this.options.runArgs,
        this.options.service,
        ...invocation.argv,
      ],
      env: invocation.env,
    };
  }

  signal(invocation: ContainerInvocation, signal: ContainerSignal): string[] {
    return namedContainerSignal(
      { engine: this.options.engine, name: invocation.name },
      signal,
    );
  }
}

export const composeRuntime = defineContainerRuntime({
  name: COMPOSE_RUNTIME,
  optionsSchema: ComposeRunOptions,
  prepare: async (context) =>
    new ComposeRunTarget(
      context.options,
      await discoverComposeService(context),
    ),
});
