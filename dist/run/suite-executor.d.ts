import { type ProgressReading } from '../model/progress.ts';
import { type SuiteResult } from '../model/run.ts';
import { type ResolvedSuite } from '../config/resolved.ts';
import type { ContainerSessions } from '../containers/sessions.ts';
import type { LiveProcesses, TreeOptions } from './process-tree.ts';
export interface ExecutionContext {
    readonly projectRoot: string;
    readonly signal: AbortSignal;
    readonly processes: LiveProcesses;
    readonly tree: TreeOptions;
    readonly platform: NodeJS.Platform;
    readonly containers: ContainerSessions;
    now(): Date;
    onReading(reading: ProgressReading): void;
}
export declare function executeSuite(suite: ResolvedSuite, context: ExecutionContext): Promise<SuiteResult>;
