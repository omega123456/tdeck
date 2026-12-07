import type { CoverageGates } from '../model/coverage.ts';
import type { ProgressReader } from '../model/progress.ts';
import type { ScopeInfo, SelectionFilters, SuiteIdentity } from '../model/run.ts';
import type { ContainerMount, ContainerRuntime } from '../plugins/container-contracts.ts';
import type { CoverageAdapter, Environment, ResultAdapter, StepCommand, WarningDetector } from '../plugins/contracts.ts';
import type { BailMode } from './schema.ts';
export interface CliOverrides {
    readonly selection: SelectionFilters;
    readonly concurrency: number | null;
    readonly bail: boolean | null;
    readonly bailAfter: number | null;
    readonly coverage: boolean;
    readonly reporter: string | null;
}
export declare const NO_OVERRIDES: CliOverrides;
export declare const StepRole: {
    readonly before: "before";
    readonly pre: "pre";
    readonly main: "main";
    readonly post: "post";
    readonly after: "after";
};
export type StepRole = (typeof StepRole)[keyof typeof StepRole];
export interface ResolvedContainer {
    readonly name: string;
    readonly runtime: ContainerRuntime;
    readonly options: unknown;
    readonly mounts: readonly ContainerMount[];
    readonly passEnv: readonly string[];
}
export interface SuiteStep {
    readonly role: StepRole;
    readonly command: StepCommand;
    readonly cwd: string;
    readonly env: Environment;
    readonly phase: string;
    readonly runsAfterMainFailure: boolean;
    readonly container: ResolvedContainer | null;
}
export interface ResolvedResults {
    readonly adapter: ResultAdapter;
    readonly path: string;
}
export declare const CoverageSetupKind: {
    readonly measure: "measure";
    readonly skipped: "skipped";
    readonly notConfigured: "not configured";
};
export interface MeasuredCoverageSetup {
    readonly kind: typeof CoverageSetupKind.measure;
    readonly adapter: CoverageAdapter;
    readonly path: string;
    readonly gates: CoverageGates;
}
export interface UnmeasuredCoverageSetup {
    readonly kind: typeof CoverageSetupKind.skipped | typeof CoverageSetupKind.notConfigured;
}
export type CoverageSetup = MeasuredCoverageSetup | UnmeasuredCoverageSetup;
export interface ResolvedWarningRule {
    readonly detector: WarningDetector;
    readonly label: string;
    readonly options: unknown;
}
export interface ResolvedSuite extends SuiteIdentity {
    readonly cwd: string;
    readonly container: ResolvedContainer | null;
    readonly tags: readonly string[];
    readonly exclusive: boolean;
    readonly steps: readonly SuiteStep[];
    readonly progress: ProgressReader;
    readonly results: ResolvedResults;
    readonly coverage: CoverageSetup;
    readonly warnings: readonly ResolvedWarningRule[];
    readonly failureLocation: RegExp | null;
    readonly reportFiles: readonly string[];
    readonly logPath: string;
}
export interface RunSettings {
    readonly title: string;
    readonly configFile: string;
    readonly projectRoot: string;
    readonly outputDir: string;
    readonly concurrency: number;
    readonly bail: number | null;
    readonly bailMode: BailMode;
    readonly failOnWarnings: boolean;
    readonly coverage: boolean;
}
export interface ReporterSelection {
    readonly terminal: string;
    readonly extras: readonly string[];
}
export interface ResolvedConfig {
    readonly settings: RunSettings;
    readonly reporters: ReporterSelection;
    readonly suites: readonly ResolvedSuite[];
    readonly scope: ScopeInfo;
}
