import type { Registries } from '../plugins/registry.ts';
import { type Outcome, type PathSegment, type SourceLines } from './problems.ts';
import type { ResolvedContainer } from './resolved.ts';
import { type Config, type ContainerReferenceConfig, type StepPlacementConfig } from './schema.ts';
export declare const DEFAULT_PASS_ENV: readonly string[];
export interface ContainerCatalogue {
    readonly named: ReadonlyMap<string, ResolvedContainer>;
    readonly fallback: ResolvedContainer | null;
}
export interface ContainerScope {
    readonly registries: Registries;
    readonly source: SourceLines;
    readonly projectRoot: string;
}
export declare function containerCatalogueFor(scope: ContainerScope, config: Config): Outcome<ContainerCatalogue>;
export interface SuiteContainerRequest {
    readonly key: string;
    readonly reference: ContainerReferenceConfig | false | undefined;
    readonly path: readonly PathSegment[];
    readonly catalogue: ContainerCatalogue;
}
export declare function suiteContainerFor(scope: ContainerScope, request: SuiteContainerRequest): Outcome<ResolvedContainer | null>;
export interface StepPlacementRequest {
    readonly placement: StepPlacementConfig | undefined;
    readonly suiteContainer: ResolvedContainer | null;
    readonly path: readonly PathSegment[];
    readonly catalogue: ContainerCatalogue;
}
export declare function stepContainerFor(scope: ContainerScope, request: StepPlacementRequest): Outcome<ResolvedContainer | null>;
