import type { HostPathMapper } from '../plugins/contracts.ts';
export interface PathBase {
    readonly cwd: string;
    readonly projectRoot: string;
    readonly toHost: HostPathMapper;
}
export declare const hostPathOf: (base: PathBase, file: string) => string;
export declare const projectPath: (base: PathBase, file: string) => string;
export interface CoveredTotal {
    readonly covered: number;
    readonly total: number;
}
export declare const noneCovered: () => CoveredTotal;
export declare const addCovered: (left: CoveredTotal, right: CoveredTotal) => CoveredTotal;
export declare function percentOf({ covered, total }: CoveredTotal): number;
