import type { Registries } from '../plugins/registry.ts';
import type { PathSegment, Problem, ProblemDetails, SourceLines } from './problems.ts';
import type { RunSettings } from './resolved.ts';
import type { SuiteConfig } from './schema.ts';
import type { ContainerCatalogue, ContainerScope } from './suite-container.ts';
export interface SharedContext {
    readonly registries: Registries;
    readonly source: SourceLines;
    readonly settings: RunSettings;
    readonly containers: ContainerCatalogue;
}
export declare class SuiteSubject {
    readonly key: string;
    readonly config: SuiteConfig;
    readonly shared: SharedContext;
    readonly cwd: string;
    constructor(key: string, config: SuiteConfig, shared: SharedContext);
    get registries(): Registries;
    get containerScope(): ContainerScope;
    get coverageOn(): boolean;
    path(segments: readonly PathSegment[]): PathSegment[];
    problem(segments: readonly PathSegment[], details: ProblemDetails): Problem;
    resolvePath(relativePath: string): string;
}
