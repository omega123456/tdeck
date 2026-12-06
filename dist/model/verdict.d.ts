import type { RunResult } from './run.ts';
export declare const VerdictStyle: {
    readonly red: "red";
    readonly yellow: "yellow";
    readonly green: "green";
};
export type VerdictStyle = (typeof VerdictStyle)[keyof typeof VerdictStyle];
export interface Verdict {
    readonly label: string;
    readonly style: VerdictStyle;
    readonly exitCode: number;
}
export declare const VERDICTS: {
    readonly interrupted: {
        readonly label: "INTERRUPTED";
        readonly style: "yellow";
        readonly exitCode: 130;
    };
    readonly failed: {
        readonly label: "FAILED";
        readonly style: "red";
        readonly exitCode: 1;
    };
    readonly failedOnWarnings: {
        readonly label: "FAILED ON WARNINGS";
        readonly style: "red";
        readonly exitCode: 1;
    };
    readonly passedWithWarnings: {
        readonly label: "PASSED WITH WARNINGS";
        readonly style: "yellow";
        readonly exitCode: 0;
    };
    readonly passed: {
        readonly label: "PASSED";
        readonly style: "green";
        readonly exitCode: 0;
    };
};
export declare function verdictOf(run: RunResult, failOnWarnings: boolean): Verdict;
