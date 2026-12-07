import { parse, type InferOutput } from 'valibot';
import type { Environment, OptionsSchema } from './contracts.ts';

export interface ContainerMount {
  readonly host: string;
  readonly container: string;
}

export const ContainerSignal = {
  terminate: 'TERM',
  kill: 'KILL',
} as const;

export type ContainerSignal =
  (typeof ContainerSignal)[keyof typeof ContainerSignal];

export interface ContainerInvocation {
  readonly name: string;
  readonly argv: readonly string[];
  readonly workdir: string;
  readonly env: Environment;
}

export interface HostCommand {
  readonly argv: readonly string[];
  readonly env: Environment;
}

export interface ContainerTarget {
  readonly mounts: readonly ContainerMount[];
  readonly shadowed: readonly string[];
  command(invocation: ContainerInvocation): HostCommand;
  signal(
    invocation: ContainerInvocation,
    signal: ContainerSignal,
  ): readonly string[] | null;
}

export interface CaptureRequest {
  readonly argv: readonly string[];
  readonly cwd: string;
}

export interface CapturedOutput {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

export type CommandCapture = (
  request: CaptureRequest,
) => Promise<CapturedOutput>;

export interface HostUser {
  readonly uid: number;
  readonly gid: number;
}

export interface ContainerRuntimeContext<TOptions = unknown> {
  readonly projectRoot: string;
  readonly options: TOptions;
  readonly hostUser: HostUser | null;
  readonly capture: CommandCapture;
}

export class ContainerSetupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContainerSetupError';
  }
}

interface ContainerRuntimeTraits<TSchema extends OptionsSchema> {
  readonly name: string;
  readonly optionsSchema: TSchema;
}

export interface ContainerRuntime extends ContainerRuntimeTraits<OptionsSchema> {
  prepare(context: ContainerRuntimeContext): Promise<ContainerTarget>;
}

export interface ContainerRuntimeDefinition<
  TSchema extends OptionsSchema,
> extends ContainerRuntimeTraits<TSchema> {
  prepare(
    context: ContainerRuntimeContext<InferOutput<TSchema>>,
  ): Promise<ContainerTarget>;
}

export const defineContainerRuntime = <TSchema extends OptionsSchema>(
  definition: ContainerRuntimeDefinition<TSchema>,
): ContainerRuntime => ({
  name: definition.name,
  optionsSchema: definition.optionsSchema,
  prepare: (context) =>
    definition.prepare({
      ...context,
      options: parse(definition.optionsSchema, context.options),
    }),
});
