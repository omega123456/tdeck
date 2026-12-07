import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Ajv, type AnySchemaObject } from 'ajv';
import { expect, test } from 'vitest';
import { parse } from 'yaml';
import { createBuiltinRegistries } from '../src/builtins.ts';
import { loadConfig } from '../src/config/load.ts';
import {
  CoverageSetupKind,
  NO_OVERRIDES,
  resolveConfig,
  StepRole,
  type ResolvedConfig,
} from '../src/config/resolve.ts';
import {
  argvCommand,
  CommandKind,
  type StepCommand,
} from '../src/plugins/contracts.ts';
import { resolvedValue, suiteNamed } from './config/project.ts';

const EXAMPLES_DIR = path.join(import.meta.dirname, '..', 'examples');
const CONFIG_SCHEMA_FILE = path.join(
  import.meta.dirname,
  '..',
  'schema',
  'config.json',
);
const CARGO_PREFIX = ['rustup', 'run', 'stable', 'cargo'];
const TEST_ARGS = ['--features', 'test-utils', '--no-default-features'];
const GATE_90 = 90;
const GATE_80 = 80;
const NEXTEST_STEP_COUNT = 4;

const exampleFiles = (): string[] =>
  readdirSync(EXAMPLES_DIR)
    .filter((name) => name.endsWith('.yml'))
    .toSorted();

const readSchema = (file: string): AnySchemaObject =>
  JSON.parse(readFileSync(file, 'utf8'));

async function resolveExample(name: string): Promise<ResolvedConfig> {
  const file = path.join(EXAMPLES_DIR, name);
  const loaded = loadConfig(file);
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.problems));
  return resolvedValue(
    await resolveConfig({
      loaded: loaded.value,
      registries: createBuiltinRegistries(),
      overrides: NO_OVERRIDES,
      reporterVariable: null,
    }),
  );
}

const argvOf = (command: StepCommand): readonly string[] =>
  command.kind === CommandKind.argv ? command.argv : [];

test('every example config matches schema/config.json and resolves with built-ins', async () => {
  const validate = new Ajv().compile(readSchema(CONFIG_SCHEMA_FILE));
  const files = exampleFiles();
  expect(files).toEqual([
    'containers.yml',
    'generic-junit.yml',
    'gitviewer.yml',
    'go.yml',
    'jest.yml',
    'php.yml',
    'python.yml',
    'with-plugin.yml',
  ]);
  for (const name of files) {
    const raw = parse(readFileSync(path.join(EXAMPLES_DIR, name), 'utf8'));
    expect(validate(raw), name).toBe(true);
    const resolved = await resolveExample(name);
    expect(resolved.suites.length, name).toBeGreaterThan(0);
  }
});

test('examples/with-plugin.yml loads custom-reporter.ts and selects custom-summary as an extra reporter', async () => {
  const resolved = await resolveExample('with-plugin.yml');
  expect(resolved.reporters).toEqual({
    terminal: 'auto',
    extras: ['custom-summary'],
  });
  expect(resolved.suites.map((suite) => suite.key)).toEqual(['unit']);
});

test('examples/gitviewer.yml resolves frontend and e2e suites with gates, warnings, and exclusive flag', async () => {
  const resolved = await resolveExample('gitviewer.yml');
  expect(resolved.settings.failOnWarnings).toBe(true);
  expect(resolved.suites.map((suite) => suite.key)).toEqual([
    'frontend',
    'backend',
    'e2e',
  ]);

  const frontend = suiteNamed(resolved, 'frontend');
  expect(frontend.runner).toBe('Vitest');
  expect(frontend.cwd).toBe(EXAMPLES_DIR);
  expect(frontend.coverage).toMatchObject({
    kind: CoverageSetupKind.measure,
    gates: { lines: GATE_90, functions: GATE_90, statements: GATE_90 },
  });
  expect(
    frontend.warnings.map((rule) => ({
      label: rule.label,
      options: rule.options,
    })),
  ).toEqual([
    {
      label: 'React act(...) not wrapped',
      options: { pattern: 'not wrapped in act\\(' },
    },
  ]);

  const e2e = suiteNamed(resolved, 'e2e');
  expect(e2e.runner).toBe('Playwright');
  expect(e2e.exclusive).toBe(true);
  expect(e2e.coverage.kind).toBe(CoverageSetupKind.notConfigured);
});

test('examples/gitviewer.yml resolves backend nextest steps with cwds and rustup cargo prefix', async () => {
  const resolved = await resolveExample('gitviewer.yml');
  const backend = suiteNamed(resolved, 'backend');
  const backendCwd = path.join(EXAMPLES_DIR, 'src-tauri');

  expect(backend.runner).toBe('nextest');
  expect(backend.cwd).toBe(backendCwd);
  expect(backend.coverage).toMatchObject({
    kind: CoverageSetupKind.measure,
    gates: { lines: GATE_90, functions: GATE_90, regions: GATE_80 },
  });
  expect(backend.steps).toHaveLength(NEXTEST_STEP_COUNT);
  expect(backend.steps[0]).toMatchObject({
    role: StepRole.before,
    command: argvCommand(['node', 'scripts/prune-rust-coverage.mjs']),
    cwd: EXAMPLES_DIR,
  });

  const nextestSteps = backend.steps.filter(
    (step) => step.role !== StepRole.before,
  );
  expect(nextestSteps.map((step) => step.role)).toEqual([
    StepRole.pre,
    StepRole.main,
    StepRole.post,
  ]);
  for (const step of nextestSteps) {
    expect(step.cwd).toBe(backendCwd);
    expect(argvOf(step.command).slice(0, CARGO_PREFIX.length)).toEqual(
      CARGO_PREFIX,
    );
  }
  const mainArgv = argvOf(nextestSteps[1].command);
  expect(mainArgv.slice(-TEST_ARGS.length)).toEqual(TEST_ARGS);
  expect(nextestSteps[2].runsAfterMainFailure).toBe(true);
});

test('examples/containers.yml places suites and lifecycle steps in their containers', async () => {
  const resolved = await resolveExample('containers.yml');
  const containerOf = (key: string) => suiteNamed(resolved, key).container;
  expect(containerOf('js')?.name).toBe('node');
  expect(containerOf('php')?.options).toMatchObject({
    service: 'cli',
    deps: false,
  });
  expect(containerOf('lint')?.passEnv).toEqual(['CI', 'GITHUB_ACTIONS']);
  const e2e = suiteNamed(resolved, 'e2e');
  expect(
    e2e.steps.map((step) => [step.role, step.container?.name ?? 'host']),
  ).toEqual([
    [StepRole.before, 'php'],
    [StepRole.before, 'node'],
    [StepRole.before, 'host'],
    [StepRole.main, 'browser'],
    [StepRole.after, 'host'],
  ]);
});
