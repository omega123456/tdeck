import { ContainerSignal, type CapturedOutput, type ContainerInvocation } from '../../plugins/container-contracts.ts';
import type { Environment } from '../../plugins/contracts.ts';
export declare const NameOption: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<undefined>, import("valibot").MinLengthAction<string, 1, undefined>]>;
export declare const EngineOption: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<undefined>, import("valibot").MinLengthAction<string, 1, undefined>]>, undefined>, import("valibot").MinLengthAction<string[], 1, undefined>]>, readonly string[]>;
export declare const ExtraArgumentsOption: import("valibot").OptionalSchema<import("valibot").ArraySchema<import("valibot").StringSchema<undefined>, undefined>, readonly string[]>;
export declare const envFlags: (env: Environment) => string[];
export declare const pidRecordingArgv: (invocation: ContainerInvocation) => string[];
export declare const pidSignalArgv: (invocation: ContainerInvocation, signal: ContainerSignal) => string[];
export interface NamedContainer {
    readonly engine: readonly string[];
    readonly name: string;
}
export declare const namedContainerSignal: (container: NamedContainer, signal: ContainerSignal) => string[];
export declare function successfulOutput(captured: CapturedOutput, description: string): string;
