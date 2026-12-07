import type { ContainerRuntime } from './container-contracts.ts';
import type { CoverageAdapter, PluginRegistrars, Preset, Registrar, ReporterDefinition, ResultAdapter, WarningDetector } from './contracts.ts';
interface Named {
    readonly name: string;
}
export declare class DuplicateRegistrationError extends Error {
    readonly kind: string;
    readonly entryName: string;
    constructor(kind: string, entryName: string);
}
export declare class Registry<TEntry extends Named> implements Registrar<TEntry> {
    #private;
    readonly kind: string;
    constructor(kind: string);
    register(entry: TEntry): void;
    get(name: string): TEntry | undefined;
    has(name: string): boolean;
    names(): string[];
    values(): TEntry[];
}
export declare class Registries implements PluginRegistrars {
    readonly resultAdapters: Registry<ResultAdapter>;
    readonly coverageAdapters: Registry<CoverageAdapter>;
    readonly presets: Registry<Preset>;
    readonly reporters: Registry<ReporterDefinition>;
    readonly detectors: Registry<WarningDetector>;
    readonly containerRuntimes: Registry<ContainerRuntime>;
}
export {};
