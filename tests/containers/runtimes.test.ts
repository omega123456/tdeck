import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { composeServiceFrom } from '../../src/containers/compose-config.ts';
import { composeExecRuntime } from '../../src/containers/runtimes/compose-exec.ts';
import { composeRuntime } from '../../src/containers/runtimes/compose.ts';
import { dockerExecRuntime } from '../../src/containers/runtimes/docker-exec.ts';
import { dockerRunRuntime } from '../../src/containers/runtimes/docker-run.ts';
import {
  ContainerSetupError,
  ContainerSignal,
  type CaptureRequest,
  type CapturedOutput,
  type ContainerRuntime,
  type ContainerInvocation,
  type HostUser,
} from '../../src/plugins/container-contracts.ts';
import { fixture } from '../builders.ts';

const PROJECT = '/host/project';
const COMPOSE_CONFIG = readFileSync(fixture('compose-config.json'), 'utf8');
const INSPECT_MOUNTS = readFileSync(
  fixture('docker-inspect-mounts.json'),
  'utf8',
);
const HOST_UID = 501;
const HOST_GID = 20;
const FAILED_EXIT_CODE = 1;
const HOST_USER: HostUser = { uid: HOST_UID, gid: HOST_GID };

const invocation: ContainerInvocation = {
  name: 'tdeck-unit-ab12cd34',
  argv: ['npx', '--no', 'vitest', 'run'],
  workdir: '/app',
  env: { GREETING: 'hello', CI: 'true' },
};

interface FakeCapture {
  readonly requests: CaptureRequest[];
  capture(request: CaptureRequest): Promise<CapturedOutput>;
}

function capturing(stdout: string, exitCode = 0): FakeCapture {
  const requests: CaptureRequest[] = [];
  return {
    requests: requests,
    capture: (request) => {
      requests.push(request);
      return Promise.resolve({
        exitCode: exitCode,
        stdout: stdout,
        stderr: '',
      });
    },
  };
}

interface PrepareRequest {
  readonly runtime: ContainerRuntime;
  readonly options: Record<string, unknown>;
  readonly fake: FakeCapture;
  readonly hostUser?: HostUser | null;
}

const prepare = (request: PrepareRequest) =>
  request.runtime.prepare({
    projectRoot: PROJECT,
    options: request.options,
    hostUser: request.hostUser ?? null,
    capture: request.fake.capture,
  });

test('compose config yields bind mounts, hidden targets and the profiles of the service and its dependencies', () => {
  expect(composeServiceFrom(COMPOSE_CONFIG, 'app')).toEqual({
    mounts: [{ host: PROJECT, container: '/app' }],
    shadowed: ['/app/node_modules', '/tmp/cache'],
    profiles: ['qa', 'backend'],
  });
});

test('an unknown compose service names the known services with a suggestion', () => {
  expect(() => composeServiceFrom(COMPOSE_CONFIG, 'ap')).toThrow(
    'compose service "ap" not found (services: app, db); did you mean "app"?',
  );
});

test('compose runs a fresh container per step with detected profiles, workdir and env names', async () => {
  const fake = capturing(COMPOSE_CONFIG);
  const target = await prepare({
    runtime: composeRuntime,
    options: { service: 'app', runArgs: ['--quiet-pull'] },
    fake: fake,
  });
  expect(fake.requests).toEqual([
    {
      argv: [
        'docker',
        'compose',
        '--profile',
        '*',
        'config',
        '--format',
        'json',
      ],
      cwd: PROJECT,
    },
  ]);
  expect(target.mounts).toEqual([{ host: PROJECT, container: '/app' }]);
  expect(target.command(invocation)).toEqual({
    argv: [
      'docker',
      'compose',
      '--profile',
      'qa',
      '--profile',
      'backend',
      'run',
      '--rm',
      '-T',
      '--name',
      'tdeck-unit-ab12cd34',
      '--no-deps',
      '--workdir',
      '/app',
      '-e',
      'GREETING',
      '-e',
      'CI',
      '--quiet-pull',
      'app',
      'npx',
      '--no',
      'vitest',
      'run',
    ],
    env: invocation.env,
  });
});

test('compose stops a container by name, then removes it by force', async () => {
  const target = await prepare({
    runtime: composeRuntime,
    options: { service: 'app' },
    fake: capturing(COMPOSE_CONFIG),
  });
  expect(target.signal(invocation, ContainerSignal.terminate)).toEqual([
    'docker',
    'kill',
    '--signal',
    'TERM',
    'tdeck-unit-ab12cd34',
  ]);
  expect(target.signal(invocation, ContainerSignal.kill)).toEqual([
    'docker',
    'rm',
    '--force',
    'tdeck-unit-ab12cd34',
  ]);
});

test('compose honours files, project, explicit profiles, dependencies and another engine', async () => {
  const fake = capturing(COMPOSE_CONFIG);
  const target = await prepare({
    runtime: composeRuntime,
    options: {
      service: 'app',
      files: ['compose.test.yml'],
      project: 'ci',
      profiles: ['qa'],
      deps: true,
      engine: ['podman'],
    },
    fake: fake,
  });
  expect(fake.requests[0].argv).toEqual([
    'podman',
    'compose',
    '--file',
    'compose.test.yml',
    '--project-name',
    'ci',
    '--profile',
    '*',
    'config',
    '--format',
    'json',
  ]);
  const argv = target.command(invocation).argv;
  expect(argv.slice(0, argv.indexOf('-e'))).toEqual([
    'podman',
    'compose',
    '--file',
    'compose.test.yml',
    '--project-name',
    'ci',
    '--profile',
    'qa',
    'run',
    '--rm',
    '-T',
    '--name',
    'tdeck-unit-ab12cd34',
    '--workdir',
    '/app',
  ]);
});

test('compose exec records the runner pid so it can be signalled inside the running service', async () => {
  const target = await prepare({
    runtime: composeExecRuntime,
    options: { service: 'app' },
    fake: capturing(COMPOSE_CONFIG),
  });
  expect(target.command(invocation).argv).toEqual([
    'docker',
    'compose',
    '--profile',
    'qa',
    '--profile',
    'backend',
    'exec',
    '-T',
    '--workdir',
    '/app',
    '-e',
    'GREETING',
    '-e',
    'CI',
    'app',
    'sh',
    '-c',
    'echo $$ > /tmp/tdeck-unit-ab12cd34.pid; exec "$@"',
    'tdeck-shim',
    'npx',
    '--no',
    'vitest',
    'run',
  ]);
  expect(target.signal(invocation, ContainerSignal.kill)).toEqual([
    'docker',
    'compose',
    '--profile',
    'qa',
    '--profile',
    'backend',
    'exec',
    '-T',
    'app',
    'sh',
    '-c',
    'kill -s KILL "$(cat /tmp/tdeck-unit-ab12cd34.pid)"',
  ]);
});

test('docker run mounts the project itself and runs as the host user by default', async () => {
  const fake = capturing('');
  const target = await prepare({
    runtime: dockerRunRuntime,
    options: { image: 'node:22', runArgs: ['--network', 'host'] },
    fake: fake,
    hostUser: HOST_USER,
  });
  expect(fake.requests).toEqual([]);
  expect(target.mounts).toEqual([{ host: PROJECT, container: '/workspace' }]);
  expect(target.command({ ...invocation, workdir: '/workspace' }).argv).toEqual(
    [
      'docker',
      'run',
      '--rm',
      '--name',
      'tdeck-unit-ab12cd34',
      '--volume',
      '/host/project:/workspace',
      '--workdir',
      '/workspace',
      '--user',
      '501:20',
      '-e',
      'GREETING',
      '-e',
      'CI',
      '--network',
      'host',
      'node:22',
      'npx',
      '--no',
      'vitest',
      'run',
    ],
  );
  expect(target.signal(invocation, ContainerSignal.terminate)).toEqual([
    'docker',
    'kill',
    '--signal',
    'TERM',
    'tdeck-unit-ab12cd34',
  ]);
});

const userFlagsOf = async (
  user: string,
  hostUser: HostUser | null,
): Promise<readonly string[]> => {
  const target = await prepare({
    runtime: dockerRunRuntime,
    options: { image: 'node:22', user: user, mountAt: '/code' },
    fake: capturing(''),
    hostUser: hostUser,
  });
  const argv = target.command(invocation).argv;
  return argv.slice(argv.indexOf('/app') + 1, argv.indexOf('-e'));
};

test('docker run user can follow the image, be explicit, or fall back when the host has no uid', async () => {
  expect(await userFlagsOf('image', HOST_USER)).toEqual([]);
  expect(await userFlagsOf('node', HOST_USER)).toEqual(['--user', 'node']);
  expect(await userFlagsOf('host', null)).toEqual([]);
});

test('docker exec reads mounts from docker inspect and signals the recorded pid', async () => {
  const fake = capturing(INSPECT_MOUNTS);
  const target = await prepare({
    runtime: dockerExecRuntime,
    options: { container: 'dev-box', execArgs: ['--user', 'node'] },
    fake: fake,
  });
  expect(fake.requests[0].argv).toEqual([
    'docker',
    'inspect',
    '--format',
    '{{json .Mounts}}',
    'dev-box',
  ]);
  expect(target.mounts).toEqual([{ host: PROJECT, container: '/app' }]);
  expect(target.shadowed).toEqual(['/app/node_modules']);
  const argv = target.command(invocation).argv;
  expect(argv.slice(0, argv.indexOf('dev-box'))).toEqual([
    'docker',
    'exec',
    '--workdir',
    '/app',
    '-e',
    'GREETING',
    '-e',
    'CI',
    '--user',
    'node',
  ]);
  expect(target.signal(invocation, ContainerSignal.terminate)).toEqual([
    'docker',
    'exec',
    'dev-box',
    'sh',
    '-c',
    'kill -s TERM "$(cat /tmp/tdeck-unit-ab12cd34.pid)"',
  ]);
});

test('a failing discovery command becomes a container setup error', async () => {
  const fake: FakeCapture = {
    requests: [],
    capture: () =>
      Promise.resolve({
        exitCode: FAILED_EXIT_CODE,
        stdout: '',
        stderr: 'Error: No such object: dev-box\n',
      }),
  };
  const preparing = prepare({
    runtime: dockerExecRuntime,
    options: { container: 'dev-box' },
    fake: fake,
  });
  await expect(preparing).rejects.toThrow(ContainerSetupError);
  await expect(preparing).rejects.toThrow(
    'docker inspect failed: Error: No such object: dev-box',
  );
});

test('a discovery command that fails silently reports its exit code', async () => {
  const preparing = prepare({
    runtime: composeRuntime,
    options: { service: 'app' },
    fake: capturing('', FAILED_EXIT_CODE),
  });
  await expect(preparing).rejects.toThrow(
    'docker compose config failed: exited with code 1',
  );
});
