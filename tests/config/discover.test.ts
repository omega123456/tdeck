import path from 'node:path';
import { expect, test } from 'vitest';
import { discoverConfig } from '../../src/config/discover.ts';
import { problemsIn, projectWith } from './project.ts';

const SUITES = 'suites: { unit: { command: [true] } }\n';

test('tdeck.yml wins over tdeck.yaml, which wins over tdeck.json, in the same directory', () => {
  const root = projectWith({
    'all/tdeck.yml': SUITES,
    'all/tdeck.yaml': SUITES,
    'all/tdeck.json': '{}',
    'yaml-and-json/tdeck.yaml': SUITES,
    'yaml-and-json/tdeck.json': '{}',
    'json-only/tdeck.json': '{}',
  });
  const discovered = (dir: string) =>
    discoverConfig({ cwd: path.join(root, dir), explicitPath: null });
  expect(discovered('all')).toEqual({
    ok: true,
    value: path.join(root, 'all', 'tdeck.yml'),
  });
  expect(discovered('yaml-and-json')).toEqual({
    ok: true,
    value: path.join(root, 'yaml-and-json', 'tdeck.yaml'),
  });
  expect(discovered('json-only')).toEqual({
    ok: true,
    value: path.join(root, 'json-only', 'tdeck.json'),
  });
});

test('discovery walks upward from the current directory', () => {
  const root = projectWith({
    'tdeck.yml': SUITES,
    'packages/app/src/.keep': '',
  });
  expect(
    discoverConfig({
      cwd: path.join(root, 'packages', 'app', 'src'),
      explicitPath: null,
    }),
  ).toEqual({ ok: true, value: path.join(root, 'tdeck.yml') });
});

test('a directory named like a config file is not a config', () => {
  const root = projectWith({
    'nested/tdeck.yml/.keep': '',
    'tdeck.json': '{}',
  });
  expect(
    discoverConfig({ cwd: path.join(root, 'nested'), explicitPath: null }),
  ).toEqual({ ok: true, value: path.join(root, 'tdeck.json') });
});

test('no config anywhere above is a problem located at the searched directory', () => {
  const root = projectWith({ 'empty/.keep': '' });
  const searched = path.join(root, 'empty');
  const problems = problemsIn(
    discoverConfig({ cwd: searched, explicitPath: null }),
  );
  expect(problems).toEqual([
    {
      location: { kind: 'directory', dir: searched },
      path: '',
      message: 'no tdeck.yml, tdeck.yaml or tdeck.json found here or above',
      suggestion: null,
    },
  ]);
});

test('--config overrides the search and a missing file is a command line problem', () => {
  const root = projectWith({ 'ci/custom.yml': SUITES, 'tdeck.yml': SUITES });
  expect(discoverConfig({ cwd: root, explicitPath: 'ci/custom.yml' })).toEqual({
    ok: true,
    value: path.join(root, 'ci', 'custom.yml'),
  });
  const problems = problemsIn(
    discoverConfig({ cwd: root, explicitPath: 'ci/missing.yml' }),
  );
  expect(problems).toEqual([
    {
      location: { kind: 'command line' },
      path: '--config',
      message: `no config file at ${path.join(root, 'ci', 'missing.yml')}`,
      suggestion: null,
    },
  ]);
});
