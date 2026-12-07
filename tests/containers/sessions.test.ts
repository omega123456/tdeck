import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import type {
  ResolvedContainer,
  SuiteStep,
} from '../../src/config/resolved.ts';
import {
  containerInvocation,
  containerRunName,
} from '../../src/containers/invocation.ts';
import {
  ContainerSessions,
  type PreparedContainer,
} from '../../src/containers/sessions.ts';
import {
  ContainerSetupError,
  defineContainerRuntime,
  type ContainerMount,
} from '../../src/plugins/container-contracts.ts';
import {
  argvCommand,
  packageBinaryCommand,
  shellCommand,
} from '../../src/plugins/contracts.ts';
import { RUNNER_REPORTERS_DIR } from '../../src/presets/shared.ts';
import { NO_OPTIONS } from '../../src/plugins/contracts.ts';
import { fakeTarget } from '../fakes.ts';

const roots: string[] = [];

afterEach(() => {
  while (roots.length > 0) {
    const root = roots.pop();
    if (root !== undefined) rmSync(root, { recursive: true, force: true });
  }
});

function tempRoot(): string {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'tdeck-ctr-')));
  roots.push(root);
  return root;
}

interface CountingRuntime {
  readonly container: ResolvedContainer;
  prepareCount(): number;
}

function countingContainer(
  mounts: readonly ContainerMount[],
  explicit: readonly ContainerMount[] = [],
): CountingRuntime {
  let prepared = 0;
  const runtime = defineContainerRuntime({
    name: 'counting',
    optionsSchema: NO_OPTIONS,
    prepare: () => {
      prepared += 1;
      return Promise.resolve(
        fakeTarget({ mounts: mounts, shadowed: ['/app/node_modules'] }),
      );
    },
  });
  return {
    container: {
      name: 'node',
      runtime: runtime,
      options: {},
      mounts: explicit,
      passEnv: ['CI', 'UNSET_VARIABLE'],
    },
    prepareCount: () => prepared,
  };
}

const sessionsFor = (root: string): ContainerSessions =>
  new ContainerSessions({
    projectRoot: root,
    outputDir: path.join(root, 'test-results'),
    reportersDir: RUNNER_REPORTERS_DIR,
    hostUser: null,
    capture: () => Promise.reject(new Error('not used')),
  });

test('each container is prepared once per run and shares one path map', async () => {
  const root = tempRoot();
  const counting = countingContainer([{ host: root, container: '/app' }]);
  const sessions = sessionsFor(root);
  const first = await sessions.prepare(counting.container);
  const second = await sessions.prepare(counting.container);
  expect(second).toBe(first);
  expect(counting.prepareCount()).toBe(1);
  expect(first.paths.toHost('/app/src/a.ts')).toBe(path.join(root, 'src/a.ts'));
});

test('runner reporters are staged as ES modules inside the output directory and mapped into the container', async () => {
  const root = tempRoot();
  const counting = countingContainer([{ host: root, container: '/app' }]);
  const prepared = await sessionsFor(root).prepare(counting.container);
  const stagingDir = path.join(root, 'test-results', '.tdeck');
  expect(
    JSON.parse(readFileSync(path.join(stagingDir, 'package.json'), 'utf8')),
  ).toEqual({ type: 'module' });
  expect(
    existsSync(path.join(stagingDir, 'runner-reporters', 'marker-line.ts')),
  ).toBe(true);
  expect(
    prepared.paths.rewriteText(
      `--reporter=${path.join(RUNNER_REPORTERS_DIR, 'vitest.ts')}`,
    ),
  ).toBe('--reporter=/app/test-results/.tdeck/runner-reporters/vitest.ts');
});

test('explicit mounts are used alongside detected ones', async () => {
  const root = tempRoot();
  const counting = countingContainer(
    [],
    [{ host: root, container: '/workspace' }],
  );
  const prepared = await sessionsFor(root).prepare(counting.container);
  expect(prepared.paths.toContainer(path.join(root, 'a.ts'))).toBe(
    '/workspace/a.ts',
  );
});

test('an output directory the container cannot see fails with a clear message', async () => {
  const root = tempRoot();
  const counting = countingContainer([
    { host: path.join(root, 'src'), container: '/app' },
  ]);
  const preparing = sessionsFor(root).prepare(counting.container);
  await expect(preparing).rejects.toThrow(ContainerSetupError);
  await expect(preparing).rejects.toThrow(
    'container "node": test-results is not visible inside the container; mount it or list it under mounts:',
  );
});

const stepWith = (root: string, overrides: Partial<SuiteStep>): SuiteStep => ({
  role: 'main',
  command: argvCommand(['vitest']),
  cwd: root,
  env: {},
  phase: 'running',
  runsAfterMainFailure: false,
  container: null,
  ...overrides,
});

async function preparedFor(root: string): Promise<PreparedContainer> {
  const counting = countingContainer([{ host: root, container: '/app' }]);
  return sessionsFor(root).prepare(counting.container);
}

test('an invocation rewrites host paths in arguments and env, forwards set host variables and maps the workdir', async () => {
  const root = tempRoot();
  const prepared = await preparedFor(root);
  const step = stepWith(root, {
    command: argvCommand([
      'phpunit',
      '--log-junit',
      path.join(root, 'test-results', 'php-junit.xml'),
    ]),
    cwd: path.join(root, 'backend'),
    env: { REPORT: path.join(root, 'test-results', 'r.json'), MODE: 'ci' },
  });
  expect(
    containerInvocation({
      step: step,
      prepared: prepared,
      hostEnv: { CI: 'true' },
      name: 'tdeck-php-00000000',
    }),
  ).toEqual({
    name: 'tdeck-php-00000000',
    argv: ['phpunit', '--log-junit', '/app/test-results/php-junit.xml'],
    workdir: '/app/backend',
    env: { CI: 'true', REPORT: '/app/test-results/r.json', MODE: 'ci' },
  });
});

test('shell commands run through sh and package binaries through the container npx', async () => {
  const root = tempRoot();
  const prepared = await preparedFor(root);
  const argvOf = (step: SuiteStep): readonly string[] =>
    containerInvocation({
      step: step,
      prepared: prepared,
      hostEnv: {},
      name: 'tdeck-x-00000000',
    }).argv;
  expect(
    argvOf(stepWith(root, { command: shellCommand('make test') })),
  ).toEqual(['sh', '-c', 'make test']);
  expect(
    argvOf(
      stepWith(root, {
        command: packageBinaryCommand({
          packageName: 'vitest',
          binary: 'vitest',
          args: ['run', '--reporter=dot'],
        }),
      }),
    ),
  ).toEqual(['npx', '--no', 'vitest', 'run', '--reporter=dot']);
});

test('a step cwd outside every mount fails with a clear message', async () => {
  const root = tempRoot();
  const prepared = await preparedFor(root);
  expect(() =>
    containerInvocation({
      step: stepWith(root, { cwd: '/somewhere/else' }),
      prepared: prepared,
      hostEnv: {},
      name: 'tdeck-x-00000000',
    }),
  ).toThrow(
    'container "node": /somewhere/else is not visible inside the container',
  );
});

test('container names are unique per step and identify the suite', () => {
  const first = containerRunName('unit');
  expect(first).toMatch(/^tdeck-unit-[0-9a-f]{8}$/);
  expect(containerRunName('unit')).not.toBe(first);
});
