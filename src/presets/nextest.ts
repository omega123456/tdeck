import path from 'node:path';
import {
  array,
  optional,
  strictObject,
  string,
  type InferOutput,
} from 'valibot';
import { LLVM_JSON_FORMAT } from '../adapters/coverage/llvm-json.ts';
import {
  argvCommand,
  definePreset,
  type PresetContext,
  type PresetPostStep,
  type PresetResolution,
  type PresetStep,
} from '../plugins/contracts.ts';
import { NEXTEST_COUNTER } from '../progress/regex.ts';
import { JUNIT_FORMAT } from '../adapters/results/junit.ts';
import { outputFile, packageFile } from './shared.ts';

const PROFILE = 'tdeck';
const TOOL_CONFIG_TOOL = 'tdeck';
const TOOL_CONFIG_ASSET = '../../assets/nextest-tool-config.toml';
const COVERAGE_SUFFIX = '-coverage.json';
const JUNIT_PATH = ['target', 'nextest', PROFILE, 'junit.xml'];

export const NextestPhase = {
  cleaning: 'cleaning',
  building: 'building',
  coverageReport: 'coverage report',
} as const;

const NextestOptions = strictObject({
  cargo: optional(array(string()), ['cargo']),
  testArgs: optional(array(string()), []),
});

type NextestContext = PresetContext<InferOutput<typeof NextestOptions>>;

const toolConfigArgs = (): readonly string[] => [
  '--tool-config-file',
  `${TOOL_CONFIG_TOOL}:${packageFile(TOOL_CONFIG_ASSET)}`,
  '--profile',
  PROFILE,
];

const cargo = (context: NextestContext, args: readonly string[]) =>
  argvCommand([...context.options.cargo, ...args]);

const testArgs = (context: NextestContext): readonly string[] => [
  '--no-fail-fast',
  ...toolConfigArgs(),
  ...context.options.testArgs,
];

const cleanStep = (context: NextestContext): PresetStep => ({
  command: cargo(context, ['llvm-cov', 'clean', '--profraw-only']),
  phase: NextestPhase.cleaning,
});

const reportStep = (context: NextestContext): PresetPostStep => ({
  command: cargo(context, [
    'llvm-cov',
    'report',
    '--json',
    '--summary-only',
    '--output-path',
    outputFile(context, COVERAGE_SUFFIX),
  ]),
  phase: NextestPhase.coverageReport,
  runsAfterMainFailure: true,
});

const testCommand = (context: NextestContext) =>
  context.coverage
    ? cargo(context, [
        'llvm-cov',
        'nextest',
        '--no-clean',
        '--no-report',
        ...testArgs(context),
      ])
    : cargo(context, ['nextest', 'run', ...testArgs(context)]);

const resolveNextest = (context: NextestContext): PresetResolution => ({
  command: testCommand(context),
  phase: NextestPhase.building,
  reportOptions: [],
  passthroughArgs: [],
  env: {},
  preSteps: context.coverage ? [cleanStep(context)] : [],
  postSteps: context.coverage ? [reportStep(context)] : [],
  defaults: {
    runner: 'nextest',
    results: {
      format: JUNIT_FORMAT,
      path: path.join(context.cwd, ...JUNIT_PATH),
    },
    coverage: {
      format: LLVM_JSON_FORMAT,
      path: outputFile(context, COVERAGE_SUFFIX),
    },
    progress: { regex: NEXTEST_COUNTER, kind: 'count' },
    failureLocation: null,
  },
});

export const nextestPreset = definePreset({
  name: 'nextest',
  optionsSchema: NextestOptions,
  commandOverridable: false,
  injectsReportArguments: true,
  resolve: resolveNextest,
});
