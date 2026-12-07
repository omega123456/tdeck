import { strictObject, type InferOutput } from 'valibot';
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
  pidRecordingArgv,
  pidSignalArgv,
} from './shared.ts';

export const COMPOSE_EXEC_RUNTIME = 'compose-exec';

const ComposeExecOptions = strictObject({
  ...composeProjectEntries,
  execArgs: ExtraArgumentsOption,
});

type ComposeExecOptions = InferOutput<typeof ComposeExecOptions>;

class ComposeExecTarget extends ComposeTarget<ComposeExecOptions> {
  command(invocation: ContainerInvocation): HostCommand {
    return {
      argv: [
        ...this.compose,
        'exec',
        '-T',
        '--workdir',
        invocation.workdir,
        ...envFlags(invocation.env),
        ...this.options.execArgs,
        this.options.service,
        ...pidRecordingArgv(invocation),
      ],
      env: invocation.env,
    };
  }

  signal(invocation: ContainerInvocation, signal: ContainerSignal): string[] {
    return [
      ...this.compose,
      'exec',
      '-T',
      this.options.service,
      ...pidSignalArgv(invocation, signal),
    ];
  }
}

export const composeExecRuntime = defineContainerRuntime({
  name: COMPOSE_EXEC_RUNTIME,
  optionsSchema: ComposeExecOptions,
  prepare: async (context) =>
    new ComposeExecTarget(
      context.options,
      await discoverComposeService(context),
    ),
});
