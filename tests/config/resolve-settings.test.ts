import path from 'node:path';
import { expect, test } from 'vitest';
import { createBuiltinRegistries } from '../../src/builtins.ts';
import { fakeReporter } from '../fakes.ts';
import {
  problemsIn,
  problemSummary,
  resolvedValue,
  resolveProject,
  suiteNamed,
  yaml,
} from './project.ts';

const UNIT_SUITE = ['suites:', '  unit: { preset: vitest }'];
const CONFIG_CONCURRENCY = 3;
const CLI_CONCURRENCY = 4;
const CONFIG_BAIL = 2;
const CLI_BAIL_AFTER = 3;
const INVALID_BAIL_AFTER = 1.5;

test('defaults fill every unset top-level field', async () => {
  const { root, outcome } = await resolveProject(yaml(...UNIT_SUITE));
  const config = resolvedValue(outcome);
  expect(config.settings).toEqual({
    title: path.basename(root),
    configFile: path.join(root, 'tdeck.yml'),
    projectRoot: root,
    outputDir: path.join(root, 'test-results'),
    concurrency: 1,
    bail: null,
    bailMode: 'cancel',
    failOnWarnings: false,
    coverage: true,
  });
  expect(config.reporters).toEqual({ terminal: 'auto', extras: [] });
  expect(suiteNamed(config, 'unit').logPath).toBe(
    path.join(root, 'test-results', 'logs', 'unit.log'),
  );
});

test('config values replace the defaults and bail true means one failed suite', async () => {
  const { root, outcome } = await resolveProject(
    yaml(
      'title: myapp',
      'outputDir: out/results',
      'concurrency: 3',
      'bail: true',
      'bailMode: wait',
      'failOnWarnings: true',
      'reporter: plain',
      'reporters: [github]',
      ...UNIT_SUITE,
    ),
  );
  const config = resolvedValue(outcome);
  expect(config.settings).toMatchObject({
    title: 'myapp',
    outputDir: path.join(root, 'out', 'results'),
    concurrency: CONFIG_CONCURRENCY,
    bail: 1,
    bailMode: 'wait',
    failOnWarnings: true,
  });
  expect(config.reporters).toEqual({ terminal: 'plain', extras: ['github'] });
});

test('CLI overrides win over config values, including --bail, --bail-after and --no-bail', async () => {
  const config = yaml('concurrency: 3', 'bail: 2', ...UNIT_SUITE);
  const settingsWith = async (
    overrides: Parameters<typeof resolveProject>[1],
  ) =>
    resolvedValue((await resolveProject(config, overrides)).outcome).settings;
  expect(await settingsWith({})).toMatchObject({
    concurrency: CONFIG_CONCURRENCY,
    bail: CONFIG_BAIL,
  });
  expect(
    await settingsWith({
      overrides: { concurrency: CLI_CONCURRENCY, bail: true },
    }),
  ).toMatchObject({ concurrency: CLI_CONCURRENCY, bail: 1 });
  expect(
    await settingsWith({ overrides: { bailAfter: CLI_BAIL_AFTER } }),
  ).toMatchObject({ bail: CLI_BAIL_AFTER });
  expect(await settingsWith({ overrides: { bail: false } })).toMatchObject({
    bail: null,
  });
});

test('--bail with --bail-after and invalid flag numbers are usage problems', async () => {
  const problemsWith = async (overrides: object) =>
    problemsIn(
      (await resolveProject(yaml(...UNIT_SUITE), { overrides: overrides }))
        .outcome,
    ).map(problemSummary);
  expect(await problemsWith({ bail: true, bailAfter: CONFIG_BAIL })).toEqual([
    {
      path: '--bail-after',
      message: '--bail and --bail-after cannot be used together',
      suggestion: null,
    },
  ]);
  expect(await problemsWith({ bail: false, bailAfter: CONFIG_BAIL })).toEqual([
    {
      path: '--bail-after',
      message: '--no-bail and --bail-after cannot be used together',
      suggestion: null,
    },
  ]);
  expect(
    await problemsWith({ concurrency: 0, bailAfter: INVALID_BAIL_AFTER }),
  ).toEqual([
    {
      path: '--concurrency',
      message: 'expected a whole number of at least 1, got 0',
      suggestion: null,
    },
    {
      path: '--bail-after',
      message: 'expected a whole number of at least 1, got 1.5',
      suggestion: null,
    },
  ]);
});

test('the terminal reporter comes from --reporter, then TDECK_REPORTER, then config, then auto', async () => {
  const config = yaml('reporter: live', ...UNIT_SUITE);
  const terminalWith = async (options: Parameters<typeof resolveProject>[1]) =>
    resolvedValue((await resolveProject(config, options)).outcome).reporters
      .terminal;
  expect(
    resolvedValue((await resolveProject(yaml(...UNIT_SUITE))).outcome).reporters
      .terminal,
  ).toBe('auto');
  expect(await terminalWith({})).toBe('live');
  expect(await terminalWith({ reporterVariable: 'github' })).toBe('github');
  expect(
    await terminalWith({
      reporterVariable: 'github',
      overrides: { reporter: 'plain' },
    }),
  ).toBe('plain');
});

test('unknown reporters are reported where they were chosen', async () => {
  const flag = await resolveProject(yaml(...UNIT_SUITE), {
    overrides: { reporter: 'plian' },
  });
  expect(problemsIn(flag.outcome)).toEqual([
    {
      location: { kind: 'command line' },
      path: '--reporter',
      message: 'unknown reporter "plian"',
      suggestion: 'did you mean "plain"?',
    },
  ]);
  const variable = await resolveProject(yaml(...UNIT_SUITE), {
    reporterVariable: 'githb',
  });
  expect(problemsIn(variable.outcome).map(problemSummary)).toEqual([
    {
      path: 'TDECK_REPORTER',
      message: 'unknown reporter "githb"',
      suggestion: 'did you mean "github"?',
    },
  ]);
  const configured = await resolveProject(
    yaml('reporter: lve', 'reporters: [auto, slack]', ...UNIT_SUITE),
  );
  expect(
    problemsIn(configured.outcome).map((problem) => ({
      line: problem.location.kind === 'source' ? problem.location.line : null,
      ...problemSummary(problem),
    })),
  ).toEqual([
    {
      line: 1,
      path: 'reporter',
      message: 'unknown reporter "lve"',
      suggestion: 'did you mean "live"?',
    },
    {
      line: 2,
      path: 'reporters.0',
      message: 'unknown reporter "auto"',
      suggestion: null,
    },
    {
      line: 2,
      path: 'reporters.1',
      message: 'unknown reporter "slack"',
      suggestion: null,
    },
  ]);
});

test('json-report is rejected as a terminal reporter and auto is suggested for terminal typos', async () => {
  const registries = createBuiltinRegistries();
  const configured = await resolveProject(
    yaml('reporter: json-report', ...UNIT_SUITE),
    { registries: registries },
  );
  expect(problemsIn(configured.outcome).map(problemSummary)).toEqual([
    {
      path: 'reporter',
      message: 'reporter "json-report" cannot be used as a terminal reporter',
      suggestion: null,
    },
  ]);
  const flag = await resolveProject(yaml(...UNIT_SUITE), {
    registries: registries,
    overrides: { reporter: 'json-report' },
  });
  expect(problemsIn(flag.outcome)).toEqual([
    {
      location: { kind: 'command line' },
      path: '--reporter',
      message: 'reporter "json-report" cannot be used as a terminal reporter',
      suggestion: null,
    },
  ]);
  const variable = await resolveProject(yaml(...UNIT_SUITE), {
    registries: registries,
    reporterVariable: 'json-report',
  });
  expect(problemsIn(variable.outcome).map(problemSummary)).toEqual([
    {
      path: 'TDECK_REPORTER',
      message: 'reporter "json-report" cannot be used as a terminal reporter',
      suggestion: null,
    },
  ]);
  const autoTypo = await resolveProject(yaml('reporter: aut', ...UNIT_SUITE), {
    registries: registries,
  });
  expect(problemsIn(autoTypo.outcome).map(problemSummary)).toEqual([
    {
      path: 'reporter',
      message: 'unknown reporter "aut"',
      suggestion: 'did you mean "auto"?',
    },
  ]);
  const jsonTypo = await resolveProject(
    yaml('reporter: json-repor', ...UNIT_SUITE),
    { registries: registries },
  );
  expect(problemsIn(jsonTypo.outcome).map(problemSummary)).toEqual([
    {
      path: 'reporter',
      message: 'unknown reporter "json-repor"',
      suggestion: null,
    },
  ]);
});

test('plugin reporters with terminal false are rejected as terminal reporters and omitted from suggestions but allowed in reporters', async () => {
  const registries = createBuiltinRegistries();
  registries.reporters.register({
    ...fakeReporter('slack-notify'),
    terminal: false,
  });
  const asTerminal = await resolveProject(
    yaml('reporter: slack-notify', ...UNIT_SUITE),
    { registries: registries },
  );
  expect(problemsIn(asTerminal.outcome).map(problemSummary)).toEqual([
    {
      path: 'reporter',
      message: 'reporter "slack-notify" cannot be used as a terminal reporter',
      suggestion: null,
    },
  ]);
  const typo = await resolveProject(
    yaml('reporter: slack-notif', ...UNIT_SUITE),
    { registries: registries },
  );
  expect(problemsIn(typo.outcome).map(problemSummary)).toEqual([
    {
      path: 'reporter',
      message: 'unknown reporter "slack-notif"',
      suggestion: null,
    },
  ]);
  const asExtra = await resolveProject(
    yaml('reporters: [slack-notify]', ...UNIT_SUITE),
    { registries: registries },
  );
  expect(resolvedValue(asExtra.outcome).reporters).toEqual({
    terminal: 'auto',
    extras: ['slack-notify'],
  });
});
