import { number, optional, strictObject } from 'valibot';
import { expect, test } from 'vitest';
import {
  argvCommand,
  defineDetector,
  definePlugin,
  definePreset,
  shellCommand,
  type PresetResolution,
} from '../../src/plugins/contracts.ts';
import { Registries } from '../../src/plugins/registry.ts';
import { fakeReporter } from '../fakes.ts';

const DEFAULT_WORKERS = 4;
const THRESHOLD_MS = 500;

const resolutionWith = (command: readonly string[]): PresetResolution => ({
  command: argvCommand(command),
  phase: 'running',
  reportOptions: [],
  passthroughArgs: [],
  env: {},
  preSteps: [],
  postSteps: [],
  defaults: {
    runner: 'fake',
    results: null,
    coverage: null,
    progress: 'none',
    failureLocation: null,
  },
});

test('a defined preset receives its options parsed by its own schema, defaults applied', () => {
  const preset = definePreset({
    name: 'workers',
    optionsSchema: strictObject({
      workers: optional(number(), DEFAULT_WORKERS),
    }),
    commandOverridable: true,
    injectsReportArguments: false,
    resolve: (context) =>
      resolutionWith(['run', `--workers=${context.options.workers}`]),
  });
  const resolution = preset.resolve({
    suiteKey: 'unit',
    cwd: '/project',
    outputDir: '/project/test-results',
    projectRoot: '/project',
    coverage: false,
    options: {},
  });
  expect(resolution.command).toEqual(argvCommand(['run', '--workers=4']));
  expect(preset).toMatchObject({
    name: 'workers',
    commandOverridable: true,
    injectsReportArguments: false,
  });
});

test('a defined detector receives its options parsed by its own schema', () => {
  const detector = defineDetector({
    name: 'slow',
    optionsSchema: strictObject({ thresholdMs: number() }),
    defaultLabel: 'Slow tests',
    detect: (context) =>
      context.outputs.map((output) => ({
        file: output.file,
        count: context.options.thresholdMs,
        firstMessage: output.output,
      })),
  });
  expect(
    detector.detect({
      outputs: [{ file: 'a.test.ts', output: 'slow' }],
      options: { thresholdMs: THRESHOLD_MS },
    }),
  ).toEqual([{ file: 'a.test.ts', count: THRESHOLD_MS, firstMessage: 'slow' }]);
  expect(detector.defaultLabel).toBe('Slow tests');
});

test('a defined plugin registers into the registries it is given', async () => {
  const plugin = definePlugin((registrars) =>
    registrars.reporters.register(fakeReporter('slack')),
  );
  const registries = new Registries();
  await plugin(registries);
  expect(registries.reporters.names()).toEqual(['slack']);
  expect(shellCommand('make test')).toEqual({
    kind: 'shell',
    line: 'make test',
  });
});
