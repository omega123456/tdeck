import path from 'node:path';
import {
  array,
  boolean,
  number,
  optional,
  strictObject,
  string,
} from 'valibot';
import {
  defineContainerRuntime,
  type ContainerMount,
  type ContainerRuntime,
  type ContainerTarget,
} from '../src/plugins/container-contracts.ts';
import { emptyCounts } from '../src/model/counts.ts';
import {
  argvCommand,
  defineDetector,
  definePreset,
  NO_OPTIONS,
  packageBinaryCommand,
  REGEX_DETECTOR,
  type CoverageAdapter,
  type Preset,
  type PresetContext,
  type PresetResolution,
  type Reporter,
  type ReporterDefinition,
  type ResultAdapter,
  type WarningDetector,
} from '../src/plugins/contracts.ts';
import { NEXTEST_COUNTER } from '../src/progress/regex.ts';
import { ContainerSessions } from '../src/containers/sessions.ts';
import { RUNNER_REPORTERS_DIR } from '../src/presets/shared.ts';
import { Registries } from '../src/plugins/registry.ts';

export const fakeResultAdapter = (name: string): ResultAdapter => ({
  name: name,
  read: () => ({ counts: emptyCounts(), failures: [], outputs: [] }),
});

export const fakeCoverageAdapter = (
  name: string,
  metrics: readonly string[],
): CoverageAdapter => ({ name: name, metrics: metrics, read: () => null });

const silentReporter: Reporter = {
  runStarted: () => undefined,
  suiteStarted: () => undefined,
  suiteProgress: () => undefined,
  suiteFinished: () => undefined,
  runStopping: () => undefined,
  runFinished: () => undefined,
  runAborted: () => undefined,
};

export const fakeReporter = (name: string): ReporterDefinition => ({
  name: name,
  create: () => silentReporter,
});

export const fakeRegexDetector: WarningDetector = defineDetector({
  name: REGEX_DETECTOR,
  optionsSchema: strictObject({ pattern: string() }),
  defaultLabel: 'warning',
  detect: () => [],
});

export const fakeThresholdDetector: WarningDetector = defineDetector({
  name: 'slow-tests',
  optionsSchema: strictObject({ thresholdMs: number() }),
  defaultLabel: 'Slow tests',
  detect: () => [],
});

const outputFile = (context: PresetContext, suffix: string): string =>
  path.join(context.outputDir, `${context.suiteKey}${suffix}`);

const coverageOptions = (context: PresetContext): string[] =>
  context.coverage ? ['--coverage.enabled=true'] : [];

export const fakeVitestPreset: Preset = definePreset({
  name: 'vitest',
  optionsSchema: NO_OPTIONS,
  commandOverridable: true,
  injectsReportArguments: true,
  resolve: (context): PresetResolution => ({
    command: packageBinaryCommand({
      packageName: 'vitest',
      binary: 'vitest',
      args: ['run'],
    }),
    phase: 'running',
    reportOptions: [
      `--outputFile.junit=${outputFile(context, '-junit.xml')}`,
      ...coverageOptions(context),
    ],
    passthroughArgs: [],
    env: { FORCE_COLOR: '0' },
    preSteps: [],
    postSteps: [],
    defaults: {
      runner: 'Vitest',
      results: { format: 'junit', path: outputFile(context, '-junit.xml') },
      coverage: {
        format: 'istanbul-summary',
        path: path.join(
          context.outputDir,
          'coverage',
          context.suiteKey,
          'coverage-summary.json',
        ),
      },
      progress: 'marker',
      failureLocation: null,
    },
  }),
});

const NextestOptions = strictObject({
  cargo: optional(array(string()), ['cargo']),
  testArgs: optional(array(string()), []),
});

export const fakeNextestPreset: Preset = definePreset({
  name: 'nextest',
  optionsSchema: NextestOptions,
  commandOverridable: false,
  injectsReportArguments: true,
  resolve: (context): PresetResolution => {
    const cargo = context.options.cargo;
    const coverageReport = outputFile(context, '-coverage.json');
    return {
      command: argvCommand([
        ...cargo,
        'nextest',
        'run',
        ...context.options.testArgs,
      ]),
      phase: 'building',
      reportOptions: [],
      passthroughArgs: [],
      env: {},
      preSteps: context.coverage
        ? [
            {
              command: argvCommand([...cargo, 'llvm-cov', 'clean']),
              phase: 'cleaning',
            },
          ]
        : [],
      postSteps: context.coverage
        ? [
            {
              command: argvCommand([
                ...cargo,
                'llvm-cov',
                'report',
                coverageReport,
              ]),
              phase: 'coverage report',
              runsAfterMainFailure: true,
            },
          ]
        : [],
      defaults: {
        runner: 'nextest',
        results: {
          format: 'junit',
          path: path.join(context.cwd, 'target/nextest/tdeck/junit.xml'),
        },
        coverage: { format: 'llvm-json', path: coverageReport },
        progress: { regex: NEXTEST_COUNTER, kind: 'count' },
        failureLocation: null,
      },
    };
  },
});

export const fakePlaywrightPreset: Preset = definePreset({
  name: 'playwright',
  optionsSchema: NO_OPTIONS,
  commandOverridable: true,
  injectsReportArguments: true,
  resolve: (context): PresetResolution => ({
    command: packageBinaryCommand({
      packageName: '@playwright/test',
      binary: 'playwright',
      args: ['test'],
    }),
    phase: 'running',
    reportOptions: ['--reporter=dot,json'],
    passthroughArgs: [],
    env: {
      PLAYWRIGHT_JSON_OUTPUT_FILE: outputFile(context, '-playwright.json'),
    },
    preSteps: [],
    postSteps: [],
    defaults: {
      runner: 'Playwright',
      results: {
        format: 'playwright-json',
        path: outputFile(context, '-playwright.json'),
      },
      coverage: null,
      progress: 'marker',
      failureLocation: null,
    },
  }),
});

export const fakeGoPreset: Preset = definePreset({
  name: 'go',
  optionsSchema: NO_OPTIONS,
  commandOverridable: true,
  injectsReportArguments: true,
  resolve: (context): PresetResolution => ({
    command: argvCommand(['gotestsum', '--', './...']),
    phase: 'running',
    reportOptions: [`--junitfile=${outputFile(context, '-junit.xml')}`],
    passthroughArgs: context.coverage
      ? [`-coverprofile=${outputFile(context, '-coverage.out')}`]
      : [],
    env: { GOFLAGS: '-count=1' },
    preSteps: [],
    postSteps: [],
    defaults: {
      runner: 'gotestsum',
      results: { format: 'junit', path: outputFile(context, '-junit.xml') },
      coverage: {
        format: 'go-coverprofile',
        path: outputFile(context, '-coverage.out'),
      },
      progress: 'none',
      failureLocation: '(?<file>\\S+\\.go):(?<line>\\d+)',
    },
  }),
});

export const fakeShellPreset: Preset = definePreset({
  name: 'shell-runner',
  optionsSchema: NO_OPTIONS,
  commandOverridable: true,
  injectsReportArguments: false,
  resolve: (): PresetResolution => ({
    command: argvCommand(['make', 'test']),
    phase: 'running',
    reportOptions: [],
    passthroughArgs: [],
    env: {},
    preSteps: [],
    postSteps: [],
    defaults: {
      runner: 'make',
      results: { format: 'junit', path: 'reports/junit.xml' },
      coverage: null,
      progress: 'none',
      failureLocation: null,
    },
  }),
});

export interface FakeTargetParts {
  readonly mounts: readonly ContainerMount[];
  readonly shadowed: readonly string[];
}

export const fakeTarget = (parts: FakeTargetParts): ContainerTarget => ({
  mounts: parts.mounts,
  shadowed: parts.shadowed,
  command: (invocation) => ({
    argv: ['fake-engine', invocation.workdir, ...invocation.argv],
    env: invocation.env,
  }),
  signal: (invocation, signal) => ['fake-engine', signal, invocation.name],
});

export const fakeComposeRuntime: ContainerRuntime = defineContainerRuntime({
  name: 'compose',
  optionsSchema: strictObject({
    service: string(),
    deps: optional(boolean(), false),
  }),
  prepare: () => Promise.resolve(fakeTarget({ mounts: [], shadowed: [] })),
});

export function fakeRegistries(): Registries {
  const registries = new Registries();
  ['junit', 'playwright-json'].forEach((name) =>
    registries.resultAdapters.register(fakeResultAdapter(name)),
  );
  [
    fakeCoverageAdapter('istanbul-summary', [
      'lines',
      'functions',
      'statements',
      'branches',
    ]),
    fakeCoverageAdapter('llvm-json', ['lines', 'functions', 'regions']),
    fakeCoverageAdapter('lcov', ['lines', 'functions', 'branches']),
    fakeCoverageAdapter('go-coverprofile', ['statements']),
  ].forEach((adapter) => registries.coverageAdapters.register(adapter));
  [
    fakeVitestPreset,
    fakeNextestPreset,
    fakePlaywrightPreset,
    fakeGoPreset,
    fakeShellPreset,
  ].forEach((preset) => registries.presets.register(preset));
  ['live', 'plain', 'github'].forEach((name) =>
    registries.reporters.register(fakeReporter(name)),
  );
  registries.detectors.register(fakeRegexDetector);
  registries.detectors.register(fakeThresholdDetector);
  registries.containerRuntimes.register(fakeComposeRuntime);
  return registries;
}

export const sameHostPath = (file: string): string => file;

export const unusedContainerSessions = (root: string): ContainerSessions =>
  new ContainerSessions({
    projectRoot: root,
    outputDir: path.join(root, 'test-results'),
    reportersDir: RUNNER_REPORTERS_DIR,
    hostUser: null,
    capture: () => Promise.reject(new Error('no container runtime in tests')),
  });
