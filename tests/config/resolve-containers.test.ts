import path from 'node:path';
import { strictObject, string } from 'valibot';
import { expect, test } from 'vitest';
import { defineContainerRuntime } from '../../src/plugins/container-contracts.ts';
import { fakeRegistries, fakeTarget } from '../fakes.ts';
import {
  problemsIn,
  problemSummary,
  resolvedValue,
  resolveProject,
  suiteNamed,
  yaml,
} from './project.ts';

test('a suite runs its preset steps in a named container with default env forwarding', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'containers:',
      '  node: { runtime: compose, service: vitest }',
      'suites:',
      '  unit: { preset: vitest, container: node }',
    ),
  );
  const unit = suiteNamed(resolvedValue(outcome), 'unit');
  expect(unit.container).toMatchObject({
    name: 'node',
    options: { service: 'vitest', deps: false },
    mounts: [],
    passEnv: ['CI'],
  });
  expect(unit.container?.runtime.name).toBe('compose');
  expect(unit.steps.map((step) => step.container)).toEqual([unit.container]);
});

test('explicit mounts resolve against the config directory and passEnv replaces the default', async () => {
  const { root, outcome } = await resolveProject(
    yaml(
      'containers:',
      '  node:',
      '    runtime: compose',
      '    service: vitest',
      '    passEnv: [CI, GITHUB_ACTIONS]',
      '    mounts: [{ host: ./frontend, container: /app }]',
      'suites:',
      '  unit: { preset: vitest, container: node }',
    ),
  );
  const unit = suiteNamed(resolvedValue(outcome), 'unit');
  expect(unit.container?.mounts).toEqual([
    { host: path.join(root, 'frontend'), container: '/app' },
  ]);
  expect(unit.container?.passEnv).toEqual(['CI', 'GITHUB_ACTIONS']);
});

test('the top-level container applies to every suite unless a suite opts out or picks its own', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'container: { runtime: compose, service: app }',
      'containers:',
      '  php: { runtime: compose, service: cli }',
      'suites:',
      '  unit: { preset: vitest }',
      '  lint: { preset: vitest, container: false }',
      '  api: { preset: vitest, container: php }',
      '  inline: { preset: vitest, container: { runtime: compose, service: go } }',
    ),
  );
  const config = resolvedValue(outcome);
  expect(suiteNamed(config, 'unit').container?.name).toBe('default');
  expect(suiteNamed(config, 'lint').container).toBeNull();
  expect(suiteNamed(config, 'api').container?.name).toBe('php');
  expect(suiteNamed(config, 'inline').container).toMatchObject({
    name: 'inline (inline)',
    options: { service: 'go' },
  });
});

test('the top-level container may name a defined container', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'container: php',
      'containers:',
      '  php: { runtime: compose, service: cli }',
      'suites:',
      '  api: { preset: vitest }',
    ),
  );
  expect(suiteNamed(resolvedValue(outcome), 'api').container?.name).toBe('php');
});

test('before and after steps run on the host unless placed in a container', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'containers:',
      '  node: { runtime: compose, service: vitest }',
      '  php: { runtime: compose, service: cli }',
      'suites:',
      '  e2e:',
      '    preset: playwright',
      '    container: node',
      '    before:',
      '      - [docker, compose, up, -d]',
      '      - { command: [composer, install], container: php }',
      '      - { command: [pnpm, build], container: true }',
      '    after:',
      '      - [docker, compose, stop]',
    ),
  );
  const e2e = suiteNamed(resolvedValue(outcome), 'e2e');
  expect(
    e2e.steps.map((step) => ({
      role: step.role,
      phase: step.phase,
      runsAfterMainFailure: step.runsAfterMainFailure,
      container: step.container?.name ?? null,
    })),
  ).toEqual([
    {
      role: 'before',
      phase: 'running',
      runsAfterMainFailure: false,
      container: null,
    },
    {
      role: 'before',
      phase: 'running',
      runsAfterMainFailure: false,
      container: 'php',
    },
    {
      role: 'before',
      phase: 'running',
      runsAfterMainFailure: false,
      container: 'node',
    },
    {
      role: 'main',
      phase: 'running',
      runsAfterMainFailure: false,
      container: 'node',
    },
    {
      role: 'after',
      phase: 'cleaning up',
      runsAfterMainFailure: true,
      container: null,
    },
  ]);
});

test('unknown container names and runtimes are reported with suggestions', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'containers:',
      '  node: { runtime: compse, service: vitest }',
      'suites:',
      '  unit: { preset: vitest }',
    ),
  );
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: 'containers.node.runtime',
      message: 'unknown container runtime "compse"',
      suggestion: 'did you mean "compose"?',
    },
  ]);
  const suiteReference = await resolveProject(
    yaml(
      'containers:',
      '  node: { runtime: compose, service: vitest }',
      'suites:',
      '  unit: { preset: vitest, container: nod }',
      '  e2e:',
      '    preset: playwright',
      '    before: [{ command: [pnpm, build], container: noe }]',
    ),
  );
  expect(problemsIn(suiteReference.outcome).map(problemSummary)).toEqual([
    {
      path: 'suites.unit.container',
      message: 'unknown container "nod"',
      suggestion: 'did you mean "node"?',
    },
    {
      path: 'suites.e2e.before.0.container',
      message: 'unknown container "noe"',
      suggestion: 'did you mean "node"?',
    },
  ]);
});

test('runtime options are validated by the runtime with suggestions for unknown keys', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'containers:',
      '  node: { runtime: compose, servce: vitest }',
      'suites:',
      '  unit: { preset: vitest }',
    ),
  );
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: 'containers.node.service',
      message: 'missing required key "service"',
      suggestion: null,
    },
    {
      path: 'containers.node.servce',
      message: 'unknown key "servce"',
      suggestion: 'did you mean "service"?',
    },
  ]);
});

test('container: true on a step needs the suite itself to run in a container', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  unit:',
      '    preset: vitest',
      '    after: [{ command: [make, clean], container: true }]',
    ),
  );
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: 'suites.unit.after.0.container',
      message: 'container: true needs the suite to run in a container',
      suggestion: null,
    },
  ]);
});

test('mount container paths must be absolute', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'containers:',
      '  node:',
      '    runtime: compose',
      '    service: vitest',
      '    mounts: [{ host: ., container: app }]',
      'suites:',
      '  unit: { preset: vitest }',
    ),
  );
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: 'containers.node.mounts.0.container',
      message: 'expected an absolute container path, got "app"',
      suggestion: null,
    },
  ]);
});

test('plugins can register their own container runtimes', async () => {
  const registries = fakeRegistries();
  registries.containerRuntimes.register(
    defineContainerRuntime({
      name: 'kubectl',
      optionsSchema: strictObject({ pod: string() }),
      prepare: () => Promise.resolve(fakeTarget({ mounts: [], shadowed: [] })),
    }),
  );
  const { outcome } = await resolveProject(
    yaml(
      'containers:',
      '  cluster: { runtime: kubectl, pod: api-0 }',
      'suites:',
      '  unit: { preset: vitest, container: cluster }',
    ),
    { registries: registries },
  );
  expect(suiteNamed(resolvedValue(outcome), 'unit').container).toMatchObject({
    name: 'cluster',
    options: { pod: 'api-0' },
  });
});
