import type { ContainerMount } from '../plugins/container-contracts.ts';
export interface PathMapParts {
    readonly mounts: readonly ContainerMount[];
    readonly shadowed: readonly string[];
}
export declare class PathMap {
    #private;
    constructor(parts: PathMapParts);
    static identity(): PathMap;
    withMount(mount: ContainerMount): PathMap;
    toContainer(hostPath: string): string | null;
    readonly toHost: (containerPath: string) => string;
    readonly rewriteText: (text: string) => string;
}
