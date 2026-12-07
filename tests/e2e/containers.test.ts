import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';
import { afterEach, expect, test } from 'vitest';
import { stringify } from 'yaml';
import { FORCE_QUIT_EXIT_CODE } from '../../src/run/interrupt.ts';
import {
  createSignalController,
  readValidReport,
  runCli,
  STUB_RUNNER,
  TempProjects,
  waitUntilExited,
} from './harness.ts';

const FAKE_DOCKER = path.join(import.meta.dirname, 'stubs', 'fake-docker.mjs');
const STATE_DIR = '.fake-docker';
const FAILURE_LINE = 12;
const POLL_INTERVAL_MS = 20;
const MAX_POLLS = 150;

const CONTAINER_JUNIT = [
  '<testsuite name="bad">',
  '  <testcase name="breaks" file="/app/src/app.test.ts">',
  '    <failure message="boom">AssertionError: expected 1 to be 2\n    at /app/src/app.test.ts:12:5</failure>',
  '  </testcase>',
  '</testsuite>',
].join('\n');

const projects = new TempProjects();

afterEach(() => projects.cleanup());

interface ContainerProject {
  readonly dir: string;
  readonly state: string;
}

function containerProject(): ContainerProject {
  const dir = realpathSync(projects.create());
  const state = path.join(dir, STATE_DIR);
  mkdirSync(state);
  mkdirSync(path.join(dir, 'stub'));
  copyFileSync(STUB_RUNNER, path.join(dir, 'stub', 'runner.mjs'));
  writeFileSync(path.join(dir, 'stub', 'junit.xml'), CONTAINER_JUNIT);
  const volumes = [
    { type: 'bind', source: dir, target: '/app' },
    { type: 'volume', source: 'node_modules', target: '/app/node_modules' },
  ];
  writeFileSync(
    path.join(state, 'compose.json'),
    JSON.stringify({
      services: { app: { profiles: ['qa'], volumes: volumes } },
    }),
  );
  return { dir: dir, state: state };
}

function writeConfig(
  project: ContainerProject,
  suite: Record<string, unknown>,
): void {
  const config = {
    containers: {
      app: {
        runtime: 'compose',
        service: 'app',
        engine: [process.execPath, FAKE_DOCKER, '--state', project.state],
      },
    },
    suites: { unit: { runner: 'Stub', container: 'app', ...suite } },
  };
  writeFileSync(path.join(project.dir, 'tdeck.yml'), stringify(config));
}

const stubIn = (args: readonly string[]): string[] => [
  process.execPath,
  'stub/runner.mjs',
  ...args,
];

const engineCalls = (project: ContainerProject): string[][] =>
  readFileSync(path.join(project.state, 'calls.jsonl'), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));

test('a containerised suite gets container paths in, and relative failure locations out', async () => {
  const project = containerProject();
  writeConfig(project, {
    env: { DATA_FILE: path.join(project.dir, 'data.json') },
    command: stubIn([
      '--junit',
      path.join(project.dir, 'test-results', 'unit.xml'),
      '--junit-fixture',
      'stub/junit.xml',
      '--print-env',
      'DATA_FILE',
      '--exit',
      '1',
    ]),
    results: { format: 'junit', path: 'test-results/unit.xml' },
  });

  const output = await runCli({ cwd: project.dir });

  expect(output.exitCode).toBe(1);
  const report = readValidReport(project.dir);
  expect(report.suites[0].failures[0]).toMatchObject({
    test: 'breaks',
    location: { file: 'src/app.test.ts', line: FAILURE_LINE },
  });
  const log = readFileSync(
    path.join(project.dir, 'test-results', 'logs', 'unit.log'),
    'utf8',
  );
  expect(log).toContain('DATA_FILE=/app/data.json');
  const [discovery, run] = engineCalls(project);
  expect(discovery).toEqual([
    'compose',
    '--profile',
    '*',
    'config',
    '--format',
    'json',
  ]);
  expect(run.slice(0, run.indexOf('run') + 1)).toEqual([
    'compose',
    '--profile',
    'qa',
    'run',
  ]);
  expect(run).toEqual(
    expect.arrayContaining(['--workdir', '/app', '-e', 'DATA_FILE']),
  );
  expect(run).toContain('/app/test-results/unit.xml');
});

async function waitForContainerPid(state: string): Promise<number> {
  for (let attempt = 0; attempt < MAX_POLLS; attempt += 1) {
    const pidFile = readdirSync(state).find((name) => name.endsWith('.pid'));
    if (pidFile !== undefined) {
      return Number(readFileSync(path.join(state, pidFile), 'utf8'));
    }
    await delay(POLL_INTERVAL_MS);
  }
  throw new Error('the fake container never started');
}

test('Ctrl-C stops the container through the engine and still runs after steps', async () => {
  const project = containerProject();
  const afterMarker = path.join(project.dir, 'after.txt');
  writeConfig(project, {
    command: stubIn(['--hang']),
    results: { format: 'junit', path: 'test-results/unit.xml' },
    after: [
      [
        process.execPath,
        '-e',
        `require("node:fs").writeFileSync(${JSON.stringify(afterMarker)}, "done")`,
      ],
    ],
  });
  const signals = createSignalController();

  const running = runCli({ cwd: project.dir, signals: signals });
  const containerPid = await waitForContainerPid(project.state);
  signals.fire();
  const output = await running;

  expect(output.exitCode).toBe(FORCE_QUIT_EXIT_CODE);
  expect(await waitUntilExited(containerPid)).toBe(true);
  const stop = engineCalls(project).find((call) => call[0] === 'kill');
  expect(stop).toEqual([
    'kill',
    '--signal',
    'TERM',
    expect.stringMatching(/^tdeck-unit-[0-9a-f]+$/),
  ]);
  expect(existsSync(afterMarker)).toBe(true);
});

test('a container whose engine cannot be found fails the suite with the reason in its log', async () => {
  const project = containerProject();
  writeFileSync(
    path.join(project.dir, 'tdeck.yml'),
    stringify({
      containers: {
        app: {
          runtime: 'compose',
          service: 'app',
          engine: ['tdeck-missing-engine'],
        },
      },
      suites: {
        unit: {
          runner: 'Stub',
          container: 'app',
          command: stubIn([]),
          results: { format: 'junit', path: 'test-results/unit.xml' },
        },
      },
    }),
  );

  const output = await runCli({ cwd: project.dir });

  expect(output.exitCode).toBe(1);
  const log = readFileSync(
    path.join(project.dir, 'test-results', 'logs', 'unit.log'),
    'utf8',
  );
  expect(log).toContain('docker compose config failed');
  expect(log).toContain('tdeck-missing-engine');
});
