import type { SuiteStep } from '../config/resolved.ts';
import type { ContainerSessions } from '../containers/sessions.ts';
import type { ProcessStep } from './process.ts';
import { type TreeOptions } from './process-tree.ts';
export interface StepLaunch {
    readonly process: ProcessStep;
    readonly tree: TreeOptions;
}
export interface LaunchContext {
    readonly suiteKey: string;
    readonly projectRoot: string;
    readonly tree: TreeOptions;
    readonly containers: ContainerSessions;
}
export declare function launchFor(step: SuiteStep, context: LaunchContext): Promise<StepLaunch>;
export declare const isSetupError: (error: unknown) => error is Error;
