export interface FileWarning {
    readonly file: string;
    readonly count: number;
    readonly firstMessage: string;
}
export interface WarningIdentity {
    readonly label: string;
    readonly suite: string;
}
export interface WarningInFile extends WarningIdentity, FileWarning {
}
export interface WarningWithDetail extends WarningIdentity {
    readonly file: null;
    readonly count: number;
    readonly detail: string;
}
export type Warning = WarningInFile | WarningWithDetail;
export declare const COVERAGE_REPORT_MISSING = "coverage report missing";
export declare const warningInFile: (identity: WarningIdentity, fileWarning: FileWarning) => WarningInFile;
export interface MissingCoverageReport {
    readonly suite: string;
    readonly expectedPath: string;
}
export declare const coverageReportMissing: (missing: MissingCoverageReport) => WarningWithDetail;
export declare const totalWarnings: (warnings: readonly Warning[]) => number;
export declare const warningsByLabel: (warnings: readonly Warning[]) => Map<string, Warning[]>;
