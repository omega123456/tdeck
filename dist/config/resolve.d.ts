import { type Registries } from '../plugins/registry.ts';
import type { LoadedConfig } from './load.ts';
import { type Outcome } from './problems.ts';
import type { CliOverrides, ResolvedConfig } from './resolved.ts';
export * from './resolved.ts';
export { REPORTER_VARIABLE } from './settings.ts';
export interface ResolveRequest {
    readonly loaded: LoadedConfig;
    readonly registries: Registries;
    readonly overrides: CliOverrides;
    readonly reporterVariable: string | null;
}
export declare function resolveConfig(request: ResolveRequest): Promise<Outcome<ResolvedConfig>>;
