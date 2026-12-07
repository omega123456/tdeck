import { type Reporter, type ReporterContext, type ReporterDefinition } from '../plugins/contracts.ts';
export declare const LIVE_REPORTER = "live";
export interface LiveReporterOptions {
    readonly now?: () => Date;
    readonly intervalMs?: number;
}
export declare const createLiveReporter: (context: ReporterContext, options?: LiveReporterOptions) => Reporter;
export declare const liveReporter: ReporterDefinition;
