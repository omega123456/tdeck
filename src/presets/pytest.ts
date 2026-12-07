import { COBERTURA_FORMAT } from '../adapters/coverage/cobertura.ts';
import {
  argvCommand,
  definePreset,
  NO_OPTIONS,
  type PresetContext,
  type PresetResolution,
} from '../plugins/contracts.ts';
import {
  junitReport,
  outputFile,
  RUNNING_PHASE,
  whenCoverage,
} from './shared.ts';

const COVERAGE_SUFFIX = '-coverage.xml';

export const PYTEST_PERCENT =
  '^(?:(?<file>[^\\s:]+\\.py)\\S*\\s)?.*?\\[\\s*(?<percent>\\d+)%\\]';

const resolvePytest = (context: PresetContext): PresetResolution => ({
  command: argvCommand(['pytest']),
  phase: RUNNING_PHASE,
  reportOptions: [
    `--junit-xml=${junitReport(context).path}`,
    ...whenCoverage(context, [
      '--cov',
      `--cov-report=xml:${outputFile(context, COVERAGE_SUFFIX)}`,
    ]),
  ],
  passthroughArgs: [],
  env: {},
  preSteps: [],
  postSteps: [],
  defaults: {
    runner: 'pytest',
    results: junitReport(context),
    coverage: {
      format: COBERTURA_FORMAT,
      path: outputFile(context, COVERAGE_SUFFIX),
    },
    progress: { regex: PYTEST_PERCENT, kind: 'percent' },
    failureLocation: null,
  },
});

export const pytestPreset = definePreset({
  name: 'pytest',
  optionsSchema: NO_OPTIONS,
  commandOverridable: true,
  injectsReportArguments: true,
  resolve: resolvePytest,
});
