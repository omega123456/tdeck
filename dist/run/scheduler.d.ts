import type { ResolvedConfig, ResolvedSuite } from '../config/resolved.ts';
import { type RunResult, type SuiteResult } from '../model/run.ts';
import { type OutputStream, type Reporter } from '../plugins/contracts.ts';
import { type InterruptWiring } from './interrupt.ts';
import { type TreeOptions } from './process-tree.ts';
import { type ExecutionContext } from './suite-executor.ts';
export interface NamedReporter {
    readonly name: string;
    readonly reporter: Reporter;
}
export interface ReporterTargets {
    readonly terminal: Reporter;
    readonly extras: readonly NamedReporter[];
    readonly stderr: OutputStream;
}
export type SuiteExecutor = (suite: ResolvedSuite, context: ExecutionContext) => Promise<SuiteResult>;
export interface SchedulerOptions {
    readonly config: ResolvedConfig;
    readonly reporters: ReporterTargets;
    readonly interrupts?: InterruptWiring;
    readonly execute?: SuiteExecutor;
    readonly now?: () => Date;
    readonly platform?: NodeJS.Platform;
    readonly tree?: TreeOptions;
}
export declare function runSuites(options: SchedulerOptions): Promise<RunResult>;
