import type { RunResult } from '../model/run.ts';
import type { Reporter, ReporterContext, ReporterDefinition } from '../plugins/contracts.ts';
export declare const GITHUB_REPORTER = "github";
export declare function githubAnnotations(run: RunResult): string[];
export declare function createGitHubReporter(context: ReporterContext): Reporter;
export declare const githubReporter: ReporterDefinition;
