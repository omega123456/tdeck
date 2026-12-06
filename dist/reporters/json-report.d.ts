import { type RunResult } from '../model/run.ts';
import type { Reporter, ReporterContext, ReporterDefinition } from '../plugins/contracts.ts';
import { type JsonReport } from './report-schema.ts';
export declare const JSON_REPORT_REPORTER = "json-report";
export declare const REPORT_FILE_NAME = "tdeck-report.json";
export declare function buildJsonReport(run: RunResult, context: ReporterContext): JsonReport;
export declare function createJsonReportReporter(context: ReporterContext): Reporter;
export declare const jsonReportReporter: ReporterDefinition;
