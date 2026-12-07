import type { ProgressReader, ProgressReading } from '../model/progress.ts';
import { type ArgvCommand, type Environment, type ShellCommand } from '../plugins/contracts.ts';
import { LiveProcesses, type TreeOptions } from './process-tree.ts';
import type { SuiteLog } from './suite-log.ts';
export declare const SIGNALLED_EXIT_CODE = 1;
export declare const COMMAND_NOT_FOUND_EXIT_CODE = 127;
export type ExecutableCommand = ArgvCommand | ShellCommand;
export interface ProcessStep {
    readonly command: ExecutableCommand;
    readonly cwd: string;
    readonly env: Environment;
}
export interface ProcessContext {
    readonly log: SuiteLog;
    readonly progress: ProgressReader;
    readonly signal: AbortSignal;
    readonly processes: LiveProcesses;
    readonly tree: TreeOptions;
    readonly platform: NodeJS.Platform;
    onReading(reading: ProgressReading): void;
}
export declare const commandText: (command: ExecutableCommand) => string;
export declare function runProcess(step: ProcessStep, context: ProcessContext): Promise<number>;
