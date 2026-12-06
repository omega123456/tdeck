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

export const PHPUNIT_COUNTER =
  '(?<done>\\d+)\\s*/\\s*(?<total>\\d+)\\s*\\(\\s*\\d+%\\)';

const resolvePhpunit = (context: PresetContext): PresetResolution => ({
  command: argvCommand(['vendor/bin/phpunit']),
  phase: RUNNING_PHASE,
  reportOptions: [
    '--log-junit',
    junitReport(context).path,
    ...whenCoverage(context, [
      '--coverage-cobertura',
      outputFile(context, COVERAGE_SUFFIX),
    ]),
  ],
  passthroughArgs: [],
  env: {},
  preSteps: [],
  postSteps: [],
  defaults: {
    runner: 'PHPUnit',
    results: junitReport(context),
    coverage: {
      format: COBERTURA_FORMAT,
      path: outputFile(context, COVERAGE_SUFFIX),
    },
    progress: { regex: PHPUNIT_COUNTER, kind: 'count' },
    failureLocation: null,
  },
});

export const phpunitPreset = definePreset({
  name: 'phpunit',
  optionsSchema: NO_OPTIONS,
  commandOverridable: true,
  injectsReportArguments: true,
  resolve: resolvePhpunit,
});
