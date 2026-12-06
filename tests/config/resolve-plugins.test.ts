import path from 'node:path';
import { expect, test } from 'vitest';
import { problemsIn, resolvedValue, resolveProject, yaml } from './project.ts';

const SECOND_PLUGIN_LINE = 3;

const reporterPlugin = (reporterName: string): string =>
  [
    'export default (registrars) => {',
    `  registrars.reporters.register({ name: '${reporterName}', create: () => ({}) });`,
    '};',
    '',
  ].join('\n');

test('plugins load before references are checked, so their contributions resolve', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'plugins: [./tdeck-plugins/slack.mjs]',
      'reporters: [slack-summary]',
      'suites:',
      '  unit: { preset: vitest }',
    ),
    { files: { 'tdeck-plugins/slack.mjs': reporterPlugin('slack-summary') } },
  );
  expect(resolvedValue(outcome).reporters.extras).toEqual(['slack-summary']);
});

test('plugin failures become problems on the plugins entry and stop resolution', async () => {
  const { root, outcome } = await resolveProject(
    yaml(
      'plugins:',
      '  - ./ok.mjs',
      '  - ./missing.mjs',
      '  - ./duplicate.mjs',
      '  - ./throws.mjs',
      'suites:',
      '  unit: { preset: unknown-preset }',
    ),
    {
      files: {
        'ok.mjs': reporterPlugin('extra'),
        'duplicate.mjs': reporterPlugin('live'),
        'throws.mjs': 'export default () => { throw new Error("boom"); };\n',
      },
    },
  );
  const problems = problemsIn(outcome);
  expect(
    problems.map((problem) => ({
      path: problem.path,
      message: problem.message,
    })),
  ).toEqual([
    {
      path: 'plugins.1',
      message: `no plugin file at ${path.join(root, 'missing.mjs')}`,
    },
    { path: 'plugins.2', message: 'reporter "live" is already registered' },
    { path: 'plugins.3', message: 'plugin failed to load: boom' },
  ]);
  expect(problems[0].location).toHaveProperty('line', SECOND_PLUGIN_LINE);
});

test('a plugin that throws a non-error value is still reported', async () => {
  const { outcome } = await resolveProject(
    yaml('plugins: [./odd.mjs]', 'suites:', '  unit: { preset: vitest }'),
    { files: { 'odd.mjs': 'export default () => { throw "odd"; };\n' } },
  );
  expect(problemsIn(outcome).map((problem) => problem.message)).toEqual([
    'plugin failed to load: odd',
  ]);
});
