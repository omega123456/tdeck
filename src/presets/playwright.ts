import { PLAYWRIGHT_JSON_FORMAT } from '../adapters/results/playwright-json.ts';
import {
  definePreset,
  NO_OPTIONS,
  packageBinaryCommand,
  type PresetContext,
  type PresetResolution,
} from '../plugins/contracts.ts';
import { outputFile, RUNNING_PHASE, runnerReporter } from './shared.ts';

const RESULTS_SUFFIX = '-playwright.json';

const resolvePlaywright = (context: PresetContext): PresetResolution => ({
  command: packageBinaryCommand({
    packageName: '@playwright/test',
    binary: 'playwright',
    args: ['test'],
  }),
  phase: RUNNING_PHASE,
  reportOptions: [`--reporter=dot,json,${runnerReporter('playwright')}`],
  passthroughArgs: [],
  env: { PLAYWRIGHT_JSON_OUTPUT_FILE: outputFile(context, RESULTS_SUFFIX) },
  preSteps: [],
  postSteps: [],
  defaults: {
    runner: 'Playwright',
    results: {
      format: PLAYWRIGHT_JSON_FORMAT,
      path: outputFile(context, RESULTS_SUFFIX),
    },
    coverage: null,
    progress: 'marker',
    failureLocation: null,
  },
});

export const playwrightPreset = definePreset({
  name: 'playwright',
  optionsSchema: NO_OPTIONS,
  commandOverridable: true,
  injectsReportArguments: true,
  resolve: resolvePlaywright,
});
