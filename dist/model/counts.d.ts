export interface Counts {
    readonly passed: number;
    readonly failed: number;
    readonly flaky: number;
    readonly skipped: number;
}
export type Outcome = keyof Counts;
export declare const emptyCounts: () => Counts;
export declare const countOutcomes: (outcomes: readonly Outcome[]) => Counts;
export declare const addCounts: (left: Counts, right: Counts) => Counts;
export declare const totalTests: (counts: Counts) => number;
export declare const ranNoTests: (counts: Counts) => boolean;
