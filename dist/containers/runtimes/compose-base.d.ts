import type { ContainerInvocation, ContainerMount, ContainerRuntimeContext, ContainerSignal, ContainerTarget, HostCommand } from '../../plugins/container-contracts.ts';
import { type ComposeService } from '../compose-config.ts';
export declare const composeProjectEntries: {
    service: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<undefined>, import("valibot").MinLengthAction<string, 1, undefined>]>;
    files: import("valibot").OptionalSchema<import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<undefined>, import("valibot").MinLengthAction<string, 1, undefined>]>, undefined>, readonly []>;
    project: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<undefined>, import("valibot").MinLengthAction<string, 1, undefined>]>, undefined>;
    profiles: import("valibot").OptionalSchema<import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<undefined>, import("valibot").MinLengthAction<string, 1, undefined>]>, undefined>, undefined>;
    engine: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<undefined>, import("valibot").MinLengthAction<string, 1, undefined>]>, undefined>, import("valibot").MinLengthAction<string[], 1, undefined>]>, readonly string[]>;
};
export interface ComposeProjectOptions {
    readonly service: string;
    readonly files: readonly string[];
    readonly project?: string;
    readonly profiles?: readonly string[];
    readonly engine: readonly string[];
}
export declare const composeArguments: (options: ComposeProjectOptions, profiles: readonly string[]) => string[];
export declare function discoverComposeService(context: ContainerRuntimeContext<ComposeProjectOptions>): Promise<ComposeService>;
export declare abstract class ComposeTarget<TOptions extends ComposeProjectOptions> implements ContainerTarget {
    readonly mounts: readonly ContainerMount[];
    readonly shadowed: readonly string[];
    protected readonly options: TOptions;
    protected readonly compose: readonly string[];
    constructor(options: TOptions, service: ComposeService);
    abstract command(invocation: ContainerInvocation): HostCommand;
    abstract signal(invocation: ContainerInvocation, signal: ContainerSignal): readonly string[] | null;
}
