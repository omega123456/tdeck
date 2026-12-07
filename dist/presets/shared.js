import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JUNIT_FORMAT } from "../adapters/results/junit.js";
import { ISTANBUL_SUMMARY_FORMAT } from "../adapters/coverage/istanbul-summary.js";
export const RUNNING_PHASE = 'running';
const MODULE_EXTENSION = path.extname(fileURLToPath(import.meta.url));
const COVERAGE_DIR = 'coverage';
const ISTANBUL_SUMMARY_FILE = 'coverage-summary.json';
const JUNIT_SUFFIX = '-junit.xml';
export const outputFile = (context, suffix) => path.join(context.outputDir, `${context.suiteKey}${suffix}`);
export const coverageDir = (context) => path.join(context.outputDir, COVERAGE_DIR, context.suiteKey);
export const packageFile = (relativePath) => fileURLToPath(new URL(relativePath, import.meta.url));
export const RUNNER_REPORTERS_DIR = packageFile('../runner-reporters');
export const runnerReporter = (runner) => path.join(RUNNER_REPORTERS_DIR, `${runner}${MODULE_EXTENSION}`);
export const junitReport = (context) => ({
    format: JUNIT_FORMAT,
    path: outputFile(context, JUNIT_SUFFIX),
});
export const istanbulReport = (context) => ({
    format: ISTANBUL_SUMMARY_FORMAT,
    path: path.join(coverageDir(context), ISTANBUL_SUMMARY_FILE),
});
export const whenCoverage = (context, args) => (context.coverage ? args : []);
