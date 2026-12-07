import type { Registries } from '../plugins/registry.ts';
import type { LoadedConfig } from './load.ts';
import { type Outcome, type Problem } from './problems.ts';
import type { CliOverrides, ReporterSelection, RunSettings } from './resolved.ts';
import { type Config } from './schema.ts';
export declare const REPORTER_VARIABLE = "TDECK_REPORTER";
export declare const Flag: {
    readonly concurrency: "--concurrency";
    readonly bail: "--bail";
    readonly noBail: "--no-bail";
    readonly bailAfter: "--bail-after";
    readonly reporter: "--reporter";
    readonly suite: "--suite";
    readonly tag: "--tag";
    readonly excludeTag: "--exclude-tag";
};
export declare const overrideProblems: (overrides: CliOverrides) => Problem[];
export interface SettingsSource {
    readonly config: Config;
    readonly loaded: LoadedConfig;
    readonly overrides: CliOverrides;
}
export declare const runSettingsFor: ({ config, loaded, overrides, }: SettingsSource) => RunSettings;
export interface ReporterRequest extends SettingsSource {
    readonly registries: Registries;
    readonly reporterVariable: string | null;
}
export declare function reporterSelectionFor(request: ReporterRequest): Outcome<ReporterSelection>;
