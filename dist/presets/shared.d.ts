import type { PresetContext, ReportLocation } from '../plugins/contracts.ts';
export declare const RUNNING_PHASE = "running";
export declare const outputFile: (context: PresetContext, suffix: string) => string;
export declare const coverageDir: (context: PresetContext) => string;
export declare const packageFile: (relativePath: string) => string;
export declare const runnerReporter: (runner: string) => string;
export declare const junitReport: (context: PresetContext) => ReportLocation;
export declare const istanbulReport: (context: PresetContext) => ReportLocation;
export declare const whenCoverage: (context: PresetContext, args: readonly string[]) => readonly string[];
