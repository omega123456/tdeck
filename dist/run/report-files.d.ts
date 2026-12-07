export declare const isGlob: (pattern: string) => boolean;
export declare function expandReportPath(pattern: string): Promise<string[]>;
export declare function prepareReportFiles(patterns: readonly string[]): Promise<void>;
