import { type RunResult, type SuiteIdentity, type SuiteResult } from '../model/run.ts';
import { type Reporter, type ReporterContext, type ReporterDefinition } from '../plugins/contracts.ts';
export declare const PLAIN_REPORTER = "plain";
export declare const plainSuiteStartLine: (suite: SuiteIdentity) => string;
export declare function plainSuiteFinishLine(suite: SuiteIdentity, result: SuiteResult): string;
export declare function plainDetailLines(run: RunResult, context: ReporterContext): string[];
export declare function plainFooterLine(run: RunResult, context: ReporterContext): string;
export declare function createPlainReporter(context: ReporterContext): Reporter;
export declare const plainReporter: ReporterDefinition;
