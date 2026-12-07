export declare const END_OF_OPTIONS = "--";
export interface ReportArguments {
    readonly options: readonly string[];
    readonly passthrough: readonly string[];
}
export declare function insertOptions(args: readonly string[], options: readonly string[]): string[];
export declare function appendPassthrough(args: readonly string[], passthrough: readonly string[]): string[];
export declare const placeReportArguments: (args: readonly string[], report: ReportArguments) => string[];
