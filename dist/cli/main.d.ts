import type { OutputStream } from '../plugins/contracts.ts';
import type { Registries } from '../plugins/registry.ts';
import type { ExitFunction, SignalSource } from '../run/interrupt.ts';
export declare const OK_EXIT_CODE = 0;
export declare const INTERNAL_ERROR_EXIT_CODE = 3;
export interface MainOptions {
    readonly argv: readonly string[];
    readonly env: Readonly<Record<string, string | undefined>>;
    readonly stdout: OutputStream;
    readonly stderr: OutputStream;
    readonly cwd: string;
    readonly signalSource: SignalSource;
    readonly exit: ExitFunction;
    readonly platform?: NodeJS.Platform;
    readonly toolVersion?: string;
    readonly registries?: Registries;
    readonly now?: () => Date;
}
export declare function main(options: MainOptions): Promise<number>;
