export type MetricValues = Readonly<Record<string, number>>;
export type CoverageGates = Readonly<Record<string, number>>;
export interface FileCoverage {
    readonly file: string;
    readonly values: MetricValues;
}
export interface CoverageSummary {
    readonly totals: MetricValues;
    readonly files: readonly FileCoverage[];
}
export interface CoverageMetric {
    readonly name: string;
    readonly value: number;
    readonly gate: number | null;
    readonly met: boolean;
}
export interface FileBelowGate {
    readonly file: string;
    readonly metric: CoverageMetric;
}
export declare const CoverageStatus: {
    readonly measured: "measured";
    readonly skipped: "skipped";
    readonly noReport: "no report";
    readonly notConfigured: "not configured";
};
export type CoverageStatus = (typeof CoverageStatus)[keyof typeof CoverageStatus];
export interface MeasuredCoverage {
    readonly status: typeof CoverageStatus.measured;
    readonly metrics: readonly CoverageMetric[];
    readonly filesBelowGate: readonly FileBelowGate[];
}
export interface UnmeasuredCoverage {
    readonly status: Exclude<CoverageStatus, typeof CoverageStatus.measured>;
}
export type CoverageEvaluation = MeasuredCoverage | UnmeasuredCoverage;
export declare const coverageSkipped: UnmeasuredCoverage;
export declare const coverageNoReport: UnmeasuredCoverage;
export declare const coverageNotConfigured: UnmeasuredCoverage;
export declare const gatedMetric: (name: string, value: number, gate: number) => CoverageMetric;
export declare const ungatedMetric: (name: string, value: number) => CoverageMetric;
export interface CoverageAgainstGates {
    readonly gates: CoverageGates;
    readonly summary: CoverageSummary;
}
export declare const coverageAgainst: ({ gates, summary, }: CoverageAgainstGates) => MeasuredCoverage;
export declare const isMeasured: (coverage: CoverageEvaluation) => coverage is MeasuredCoverage;
export declare const coverageMet: (coverage: CoverageEvaluation) => boolean;
export declare const coverageFailed: (coverage: CoverageEvaluation) => boolean;
