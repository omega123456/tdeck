import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Ajv, type AnySchemaObject } from 'ajv';
import { expect, test } from 'vitest';
import { parse } from 'yaml';
import { loadConfig } from '../../src/config/load.ts';
import { NO_OVERRIDES, resolveConfig } from '../../src/config/resolve.ts';
import { argvCommand, shellCommand } from '../../src/plugins/contracts.ts';
import { CountRegexReader } from '../../src/progress/regex.ts';
import { fixture } from '../builders.ts';
import { fakeRegistries } from '../fakes.ts';
import { resolvedValue, suiteNamed } from './project.ts';

const REFERENCE_DIR = fixture('config-reference');
const REFERENCE_FILE = path.join(REFERENCE_DIR, 'tdeck.yml');
const CONFIG_SCHEMA_FILE = path.join(
  import.meta.dirname,
  '..',
  '..',
  'schema',
  'config.json',
);
const REFERENCE_CONCURRENCY = 3;
const REFERENCE_BAIL = 2;
const THRESHOLD_MS = 500;

const readSchema = (file: string): AnySchemaObject =>
  JSON.parse(readFileSync(file, 'utf8'));

async function resolvedReference() {
  const loaded = loadConfig(REFERENCE_FILE);
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.problems));
  return resolvedValue(
    await resolveConfig({
      loaded: loaded.value,
      registries: fakeRegistries(),
      overrides: NO_OVERRIDES,
      reporterVariable: null,
    }),
  );
}

test('the Config reference example validates against the generated JSON Schema', () => {
  const validate = new Ajv().compile(readSchema(CONFIG_SCHEMA_FILE));
  const reference = parse(readFileSync(REFERENCE_FILE, 'utf8'));
  expect(validate(reference)).toBe(true);
  expect(validate.errors ?? []).toEqual([]);
  expect(validate({ ...reference, concurency: 1 })).toBe(false);
});

test('the Config reference example resolves with its plugin parts registered as fakes', async () => {
  const config = await resolvedReference();
  expect(config.settings).toMatchObject({
    title: 'myapp',
    concurrency: REFERENCE_CONCURRENCY,
    bail: REFERENCE_BAIL,
    bailMode: 'cancel',
    failOnWarnings: false,
  });
  expect(config.reporters).toEqual({
    terminal: 'auto',
    extras: ['slack-summary'],
  });
  expect(config.suites.map((suite) => suite.key)).toEqual([
    'frontend',
    'backend',
    'e2e',
    'legacy',
  ]);
  expect(
    suiteNamed(config, 'frontend').warnings.map((rule) => ({
      label: rule.label,
      options: rule.options,
    })),
  ).toEqual([
    {
      label: 'React act(...) not wrapped',
      options: { pattern: 'not wrapped in act\\(' },
    },
    { label: 'Slow tests', options: { thresholdMs: THRESHOLD_MS } },
  ]);
});

test('the Config reference suites resolve their commands, cwds and readers', async () => {
  const config = await resolvedReference();
  const backend = suiteNamed(config, 'backend');
  expect(backend.steps[0]).toMatchObject({
    role: 'before',
    command: argvCommand(['node', 'scripts/prune-rust-coverage.mjs']),
    cwd: REFERENCE_DIR,
  });
  expect(
    backend.steps.every((step) => step.cwd.startsWith(REFERENCE_DIR)),
  ).toBe(true);
  expect(
    backend.steps
      .filter((step) => step.role !== 'before')
      .map((step) => step.command),
  ).toContainEqual(
    argvCommand([
      'rustup',
      'run',
      'stable',
      'cargo',
      'nextest',
      'run',
      '--features',
      'test-utils',
      '--no-default-features',
    ]),
  );
  expect(suiteNamed(config, 'e2e').exclusive).toBe(true);
  const legacy = suiteNamed(config, 'legacy');
  expect(legacy.steps.map((step) => step.command)).toEqual([
    shellCommand('./gradlew test'),
  ]);
  expect(legacy.runner).toBe('Gradle');
  expect(legacy.progress).toBeInstanceOf(CountRegexReader);
  expect(legacy.failureLocation?.exec('at src/Main.java:7')?.groups).toEqual({
    file: 'src/Main.java',
    line: '7',
  });
});
