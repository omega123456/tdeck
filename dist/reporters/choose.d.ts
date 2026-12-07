import type { ReporterSelection } from '../config/resolved.ts';
import type { OutputStream, Reporter, ReporterContext, ReporterDefinition } from '../plugins/contracts.ts';
import type { Registry } from '../plugins/registry.ts';
export interface ChosenExtraReporter {
    readonly name: string;
    readonly reporter: Reporter;
}
export interface ChosenReporters {
    readonly terminalName: string;
    readonly terminal: Reporter;
    readonly extras: readonly ChosenExtraReporter[];
    readonly stderr: OutputStream;
}
export interface AutoDetectInput {
    readonly stdout: OutputStream;
    readonly env: Readonly<Record<string, string | undefined>>;
}
export declare function autoReporterName({ stdout, env }: AutoDetectInput): string;
export interface ChooseReportersRequest {
    readonly selection: ReporterSelection;
    readonly registry: Registry<ReporterDefinition>;
    readonly context: Omit<ReporterContext, 'terminal'>;
    readonly platform?: NodeJS.Platform;
}
export declare function chooseReporters(request: ChooseReportersRequest): ChosenReporters;
