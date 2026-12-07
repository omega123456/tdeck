import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PresetContext, ReportLocation } from '../plugins/contracts.ts';
import { JUNIT_FORMAT } from '../adapters/results/junit.ts';
import { ISTANBUL_SUMMARY_FORMAT } from '../adapters/coverage/istanbul-summary.ts';

export const RUNNING_PHASE = 'running';

const MODULE_EXTENSION = path.extname(fileURLToPath(import.meta.url));
const COVERAGE_DIR = 'coverage';
const ISTANBUL_SUMMARY_FILE = 'coverage-summary.json';
const JUNIT_SUFFIX = '-junit.xml';

export const outputFile = (context: PresetContext, suffix: string): string =>
  path.join(context.outputDir, `${context.suiteKey}${suffix}`);

export const coverageDir = (context: PresetContext): string =>
  path.join(context.outputDir, COVERAGE_DIR, context.suiteKey);

export const packageFile = (relativePath: string): string =>
  fileURLToPath(new URL(relativePath, import.meta.url));

export const RUNNER_REPORTERS_DIR = packageFile('../runner-reporters');

export const runnerReporter = (runner: string): string =>
  path.join(RUNNER_REPORTERS_DIR, `${runner}${MODULE_EXTENSION}`);

export const junitReport = (context: PresetContext): ReportLocation => ({
  format: JUNIT_FORMAT,
  path: outputFile(context, JUNIT_SUFFIX),
});

export const istanbulReport = (context: PresetContext): ReportLocation => ({
  format: ISTANBUL_SUMMARY_FORMAT,
  path: path.join(coverageDir(context), ISTANBUL_SUMMARY_FILE),
});

export const whenCoverage = (
  context: PresetContext,
  args: readonly string[],
): readonly string[] => (context.coverage ? args : []);
