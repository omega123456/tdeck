import path from 'node:path';
import { expect, test } from 'vitest';
import { argvCommand, shellCommand } from '../../src/plugins/contracts.ts';
import {
  problemsIn,
  problemSummary,
  resolvedValue,
  resolveProject,
  suiteNamed,
  yaml,
} from './project.ts';

const BEFORE_STEP_COUNT = 3;

test('before steps run first, each with its cwd relative to the suite cwd', async () => {
  const { root, outcome } = await resolveProject(
    yaml(
      'suites:',
      '  backend:',
      '    preset: nextest',
      '    cwd: src-tauri',
      '    env: { RUST_LOG: info }',
      '    before:',
      '      - command: [node, scripts/prune-rust-coverage.mjs]',
      '        cwd: ..',
      '      - [cargo, fetch]',
      '      - "echo ready"',
    ),
  );
  const backend = suiteNamed(resolvedValue(outcome), 'backend');
  const suiteCwd = path.join(root, 'src-tauri');
  expect(backend.cwd).toBe(suiteCwd);
  expect(backend.steps.slice(0, BEFORE_STEP_COUNT)).toEqual([
    {
      role: 'before',
      command: argvCommand(['node', 'scripts/prune-rust-coverage.mjs']),
      cwd: root,
      env: { RUST_LOG: 'info' },
      phase: 'running',
      runsAfterMainFailure: false,
      container: null,
    },
    {
      role: 'before',
      command: argvCommand(['cargo', 'fetch']),
      cwd: suiteCwd,
      env: { RUST_LOG: 'info' },
      phase: 'running',
      runsAfterMainFailure: false,
      container: null,
    },
    {
      role: 'before',
      command: shellCommand('echo ready'),
      cwd: suiteCwd,
      env: { RUST_LOG: 'info' },
      phase: 'running',
      runsAfterMainFailure: false,
      container: null,
    },
  ]);
  expect(backend.steps[BEFORE_STEP_COUNT]).toMatchObject({
    role: 'main',
    cwd: suiteCwd,
  });
});

test('preset pre and post steps surround the main step with their phases', async () => {
  const { outcome } = await resolveProject(
    yaml('suites:', '  backend:', '    preset: nextest', '    coverage: {}'),
  );
  const backend = suiteNamed(resolvedValue(outcome), 'backend');
  expect(
    backend.steps.map((step) => ({
      role: step.role,
      phase: step.phase,
      runsAfterMainFailure: step.runsAfterMainFailure,
    })),
  ).toEqual([
    { role: 'pre', phase: 'cleaning', runsAfterMainFailure: false },
    { role: 'main', phase: 'building', runsAfterMainFailure: false },
    { role: 'post', phase: 'coverage report', runsAfterMainFailure: true },
  ]);
});

test('a suite without a preset runs its own command in its cwd with its env', async () => {
  const { root, outcome } = await resolveProject(
    yaml(
      'suites:',
      '  legacy:',
      '    cwd: java',
      '    command: [./gradlew, test]',
      '    env: { CI: "true" }',
      '    results: { format: junit, path: "build/test-results/test/*.xml" }',
    ),
  );
  const legacy = suiteNamed(resolvedValue(outcome), 'legacy');
  expect(legacy.steps).toEqual([
    {
      role: 'main',
      command: argvCommand(['./gradlew', 'test']),
      cwd: path.join(root, 'java'),
      env: { CI: 'true' },
      phase: 'running',
      runsAfterMainFailure: false,
      container: null,
    },
  ]);
  expect(legacy.results.path).toBe(
    path.join(root, 'java', 'build/test-results/test/*.xml'),
  );
  expect(legacy.runner).toBe('gradlew');
});

test('unknown presets, stray presetOptions and missing commands are reported', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  frontend:',
      '    preset: vitst',
      '  loose:',
      '    presetOptions: { cargo: [cargo] }',
    ),
  );
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: 'suites.frontend.preset',
      message: 'unknown preset "vitst"',
      suggestion: 'did you mean "vitest"?',
    },
    {
      path: 'suites.loose.presetOptions',
      message: 'presetOptions needs a preset',
      suggestion: null,
    },
    {
      path: 'suites.loose.command',
      message: 'missing command; a suite without a preset needs one',
      suggestion: null,
    },
  ]);
});

test('stray presetOptions alone are reported for a suite with a command', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  loose:',
      '    command: [make]',
      '    presetOptions: { cargo: [cargo] }',
      '    results: { format: junit, path: out.xml }',
    ),
  );
  expect(problemsIn(outcome).map((problem) => problem.path)).toEqual([
    'suites.loose.presetOptions',
  ]);
});
