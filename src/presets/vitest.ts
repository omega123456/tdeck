import {
  definePreset,
  NO_OPTIONS,
  packageBinaryCommand,
  type PresetContext,
  type PresetResolution,
} from '../plugins/contracts.ts';
import {
  coverageDir,
  istanbulReport,
  junitReport,
  RUNNING_PHASE,
  runnerReporter,
  whenCoverage,
} from './shared.ts';

const coverageOptions = (context: PresetContext): readonly string[] => [
  '--coverage.enabled=true',
  '--coverage.reporter=json-summary',
  `--coverage.reportsDirectory=${coverageDir(context)}`,
];

const resolveVitest = (context: PresetContext): PresetResolution => ({
  command: packageBinaryCommand({
    packageName: 'vitest',
    binary: 'vitest',
    args: ['run'],
  }),
  phase: RUNNING_PHASE,
  reportOptions: [
    '--reporter=dot',
    '--reporter=junit',
    `--reporter=${runnerReporter('vitest')}`,
    `--outputFile.junit=${junitReport(context).path}`,
    ...whenCoverage(context, coverageOptions(context)),
  ],
  passthroughArgs: [],
  env: {},
  preSteps: [],
  postSteps: [],
  defaults: {
    runner: 'Vitest',
    results: junitReport(context),
    coverage: istanbulReport(context),
    progress: 'marker',
    failureLocation: null,
  },
});

export const vitestPreset = definePreset({
  name: 'vitest',
  optionsSchema: NO_OPTIONS,
  commandOverridable: true,
  injectsReportArguments: true,
  resolve: resolveVitest,
});
