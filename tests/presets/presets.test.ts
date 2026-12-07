import path from 'node:path';
import { expect, test } from 'vitest';
import { createBuiltinRegistries } from '../../src/builtins.ts';
import { parseConfig } from '../../src/config/load.ts';
import { NO_OVERRIDES, resolveConfig } from '../../src/config/resolve.ts';
import {
  CoverageSetupKind,
  type MeasuredCoverageSetup,
  type ResolvedSuite,
} from '../../src/config/resolved.ts';
import {
  CommandKind,
  type PackageBinaryCommand,
  type StepCommand,
} from '../../src/plugins/contracts.ts';
import { NextestPhase } from '../../src/presets/nextest.ts';
import { MarkerProgressReader } from '../../src/progress/marker.ts';
import { NoProgressReader } from '../../src/progress/reader.ts';
import {
  CountRegexReader,
  PercentRegexReader,
} from '../../src/progress/regex.ts';

const PROJECT_ROOT = '/empty-project';
const PYTEST_PERCENT = 37;
const NEXTEST_TOTAL = 2;
const PHPUNIT_DONE = 4;
const PHPUNIT_TOTAL = 10;
const THREE_STEPS = 3;
const OVERRIDE_PREFIX = 4;
const JEST_OVERRIDE_PREFIX = 3;

const outPath = (...parts: string[]): string =>
  path.join(PROJECT_ROOT, 'test-results', ...parts);

async function resolveYaml(yaml: string, coverage = true) {
  const loaded = parseConfig(path.join(PROJECT_ROOT, 'tdeck.yml'), yaml);
  expect(loaded.ok).toBe(true);
  if (!loaded.ok) throw new Error('expected valid yaml');
  return resolveConfig({
    loaded: loaded.value,
    registries: createBuiltinRegistries(),
    overrides: { ...NO_OVERRIDES, coverage: coverage },
    reporterVariable: null,
  });
}

async function resolveSuite(
  yaml: string,
  coverage = true,
): Promise<ResolvedSuite> {
  const outcome = await resolveYaml(yaml, coverage);
  expect(outcome.ok).toBe(true);
  if (!outcome.ok) throw new Error('expected resolved suite');
  return outcome.value.suites[0];
}

function packageCommandOf(command: StepCommand): PackageBinaryCommand {
  expect(command.kind).toBe(CommandKind.packageBinary);
  if (command.kind !== CommandKind.packageBinary) {
    throw new Error('expected packageBinary command');
  }
  return command;
}

function argvCommandOf(command: StepCommand): readonly string[] {
  expect(command.kind).toBe(CommandKind.argv);
  if (command.kind !== CommandKind.argv) {
    throw new Error('expected argv command');
  }
  return command.argv;
}

function measuredCoverageOf(suite: ResolvedSuite): MeasuredCoverageSetup {
  expect(suite.coverage.kind).toBe(CoverageSetupKind.measure);
  if (suite.coverage.kind !== CoverageSetupKind.measure) {
    throw new Error('expected measured coverage');
  }
  return suite.coverage;
}

test('vitest preset resolves default command, report paths, coverage on/off, --no-coverage, and command override', async () => {
  const suite = await resolveSuite(
    'suites:\n  unit:\n    preset: vitest\n    coverage: {}',
  );
  expect(suite.runner).toBe('Vitest');
  expect(suite.progress).toBeInstanceOf(MarkerProgressReader);
  expect(suite.results.adapter.name).toBe('junit');
  expect(suite.results.path).toBe(outPath('unit-junit.xml'));
  const coverage = measuredCoverageOf(suite);
  expect(coverage.adapter.name).toBe('istanbul-summary');
  expect(coverage.path).toBe(
    outPath('coverage', 'unit', 'coverage-summary.json'),
  );
  const cmd = packageCommandOf(suite.steps[0].command);
  expect(cmd.packageName).toBe('vitest');
  expect(cmd.binary).toBe('vitest');
  expect(cmd.args[0]).toBe('run');
  expect(cmd.args).toContain('--reporter=dot');
  expect(cmd.args).toContain('--reporter=junit');
  expect(cmd.args).toContain('--coverage.enabled=true');
  expect(cmd.args).toContain('--coverage.reporter=json-summary');
  expect(
    cmd.args.some((arg) => arg.includes('/runner-reporters/vitest.ts')),
  ).toBe(true);

  const off = await resolveSuite('suites:\n  unit:\n    preset: vitest');
  expect(packageCommandOf(off.steps[0].command).args).not.toContain(
    '--coverage.enabled=true',
  );

  const noCov = await resolveSuite(
    'suites:\n  unit:\n    preset: vitest\n    coverage: {}',
    false,
  );
  expect(packageCommandOf(noCov.steps[0].command).args).not.toContain(
    '--coverage.enabled=true',
  );

  const override = await resolveSuite(
    'suites:\n  unit:\n    preset: vitest\n    command: [pnpm, exec, vitest, run, --, --filter]',
  );
  const overrideArgs = argvCommandOf(override.steps[0].command);
  expect(overrideArgs.slice(0, OVERRIDE_PREFIX)).toEqual([
    'pnpm',
    'exec',
    'vitest',
    'run',
  ]);
  expect(overrideArgs.indexOf('--reporter=junit')).toBeLessThan(
    overrideArgs.indexOf('--'),
  );
});

test('jest preset resolves default command, report paths, coverage on/off, and command override', async () => {
  const suite = await resolveSuite(
    'suites:\n  web:\n    preset: jest\n    coverage: {}',
  );
  expect(suite.runner).toBe('Jest');
  expect(suite.progress).toBeInstanceOf(MarkerProgressReader);
  expect(suite.results.adapter.name).toBe('jest-json');
  expect(suite.results.path).toBe(outPath('web-jest.json'));
  const coverage = measuredCoverageOf(suite);
  expect(coverage.adapter.name).toBe('istanbul-summary');
  expect(coverage.path).toBe(
    outPath('coverage', 'web', 'coverage-summary.json'),
  );
  const cmd = packageCommandOf(suite.steps[0].command);
  expect(cmd.packageName).toBe('jest');
  expect(cmd.binary).toBe('jest');
  expect(cmd.args).toContain('--json');
  expect(cmd.args).toContain('--coverage');
  expect(cmd.args).toContain('--coverageReporters=json-summary');
  expect(
    cmd.args.some((arg) => arg.includes('/runner-reporters/jest.ts')),
  ).toBe(true);

  const override = await resolveSuite(
    'suites:\n  web:\n    preset: jest\n    command: [npx, jest, --runInBand]',
  );
  const overrideArgs = argvCommandOf(override.steps[0].command);
  expect(overrideArgs.slice(0, JEST_OVERRIDE_PREFIX)).toEqual([
    'npx',
    'jest',
    '--runInBand',
  ]);
  expect(overrideArgs).not.toContain('--coverage');
  expect(overrideArgs).toContain('--json');
});

test('playwright preset resolves default package binary, report path, env merge, and command override', async () => {
  const defaultSuite = await resolveSuite(
    'suites:\n  e2e:\n    preset: playwright',
  );
  expect(defaultSuite.runner).toBe('Playwright');
  expect(defaultSuite.progress).toBeInstanceOf(MarkerProgressReader);
  expect(defaultSuite.results.adapter.name).toBe('playwright-json');
  expect(defaultSuite.results.path).toBe(outPath('e2e-playwright.json'));
  expect(defaultSuite.coverage.kind).toBe(CoverageSetupKind.notConfigured);
  const cmd = packageCommandOf(defaultSuite.steps[0].command);
  expect(cmd.packageName).toBe('@playwright/test');
  expect(cmd.binary).toBe('playwright');
  expect(cmd.args[0]).toBe('test');
  expect(
    cmd.args.some((arg) => arg.includes('/runner-reporters/playwright.ts')),
  ).toBe(true);
  expect(defaultSuite.steps[0].env.PLAYWRIGHT_JSON_OUTPUT_FILE).toBe(
    outPath('e2e-playwright.json'),
  );
  expect(cmd.args).toContain(`--output=${outPath('e2e-artifacts')}`);

  const override = await resolveSuite(
    'suites:\n  e2e:\n    preset: playwright\n    command: [pnpm, exec, playwright, test]\n    env:\n      BASE_URL: http://localhost:3000',
  );
  expect(
    argvCommandOf(override.steps[0].command).slice(0, OVERRIDE_PREFIX),
  ).toEqual(['pnpm', 'exec', 'playwright', 'test']);
  expect(override.steps[0].env.PLAYWRIGHT_JSON_OUTPUT_FILE).toBe(
    outPath('e2e-playwright.json'),
  );
  expect(override.steps[0].env.BASE_URL).toBe('http://localhost:3000');
});

test('nextest preset builds default and custom coverage steps, report paths, and progress reader', async () => {
  const defaultSuite = await resolveSuite(
    'suites:\n  backend:\n    preset: nextest\n    coverage: {}',
  );
  expect(defaultSuite.runner).toBe('nextest');
  expect(defaultSuite.progress).toBeInstanceOf(CountRegexReader);
  expect(defaultSuite.progress.read('PASS [0.01s] ( 1/ 2) t').reading).toEqual({
    kind: 'count',
    done: 1,
    total: NEXTEST_TOTAL,
    file: null,
  });
  expect(defaultSuite.steps).toHaveLength(THREE_STEPS);
  expect(argvCommandOf(defaultSuite.steps[0].command)[0]).toBe('cargo');

  const custom = await resolveSuite(
    [
      'suites:',
      '  backend:',
      '    preset: nextest',
      '    cwd: src-tauri',
      '    presetOptions:',
      '      cargo: [rustup, run, stable, cargo]',
      '      testArgs: [--features, test-utils, --, --nocapture]',
      '    coverage: {}',
    ].join('\n'),
  );
  expect(custom.results.adapter.name).toBe('junit');
  expect(custom.results.path).toBe(
    path.join(PROJECT_ROOT, 'src-tauri/target/nextest/tdeck/junit.xml'),
  );
  const coverage = measuredCoverageOf(custom);
  expect(coverage.adapter.name).toBe('llvm-json');
  expect(coverage.path).toBe(outPath('backend-coverage.json'));
  expect(custom.steps.map((step) => step.phase)).toEqual([
    NextestPhase.cleaning,
    NextestPhase.building,
    NextestPhase.coverageReport,
  ]);
  const expectedCargo = ['rustup', 'run', 'stable', 'cargo'];
  const expectedTestArgs = ['--features', 'test-utils', '--', '--nocapture'];
  expect(
    argvCommandOf(custom.steps[0].command).slice(0, expectedCargo.length),
  ).toEqual(expectedCargo);
  const mainArgs = argvCommandOf(custom.steps[1].command);
  expect(mainArgs.slice(-expectedTestArgs.length)).toEqual(expectedTestArgs);
  expect(mainArgs.indexOf('--profile')).toBeLessThan(
    mainArgs.indexOf('--features'),
  );
  expect(custom.steps[2].runsAfterMainFailure).toBe(true);
});

test('nextest coverage run passes --no-report without --no-clean, which cargo-llvm-cov rejects as a conflicting pair', async () => {
  const suite = await resolveSuite(
    'suites:\n  backend:\n    preset: nextest\n    coverage: {}',
  );
  const testRunArgs = argvCommandOf(suite.steps[1].command);

  expect(testRunArgs).toContain('--no-report');
  expect(testRunArgs).not.toContain('--no-clean');
});

test('nextest preset supports coverage off and rejects command override', async () => {
  const off = await resolveSuite(
    'suites:\n  backend:\n    preset: nextest\n    presetOptions:\n      testArgs: [--lib]',
  );
  expect(off.steps).toHaveLength(1);
  expect(argvCommandOf(off.steps[0].command)).toContain('nextest');
  expect(argvCommandOf(off.steps[0].command).at(-1)).toBe('--lib');

  const rejected = await resolveYaml(
    'suites:\n  backend:\n    preset: nextest\n    command: [cargo, test]',
  );
  expect(rejected.ok).toBe(false);
});

test('pytest preset resolves default command, override, report paths, display defaults, and coverage off', async () => {
  const defaultSuite = await resolveSuite(
    'suites:\n  api:\n    preset: pytest\n    coverage: {}',
  );
  expect(defaultSuite.runner).toBe('pytest');
  expect(defaultSuite.progress).toBeInstanceOf(PercentRegexReader);
  expect(defaultSuite.progress.read('test_a.py [ 37%]').reading).toEqual({
    kind: 'percent',
    percent: PYTEST_PERCENT,
    file: 'test_a.py',
  });
  expect(defaultSuite.results.adapter.name).toBe('junit');
  expect(defaultSuite.results.path).toBe(outPath('api-junit.xml'));
  const coverage = measuredCoverageOf(defaultSuite);
  expect(coverage.adapter.name).toBe('cobertura');
  expect(coverage.path).toBe(outPath('api-coverage.xml'));
  const defaultArgs = argvCommandOf(defaultSuite.steps[0].command);
  expect(defaultArgs[0]).toBe('pytest');
  expect(defaultArgs).toContain('--cov');

  const override = await resolveSuite(
    'suites:\n  api:\n    preset: pytest\n    command: [uv, run, pytest, tests/]\n    coverage: {}',
  );
  const overrideArgs = argvCommandOf(override.steps[0].command);
  expect(overrideArgs.slice(0, OVERRIDE_PREFIX)).toEqual([
    'uv',
    'run',
    'pytest',
    'tests/',
  ]);
  expect(overrideArgs).toContain('--cov');

  const off = await resolveSuite('suites:\n  api:\n    preset: pytest');
  expect(argvCommandOf(off.steps[0].command)).not.toContain('--cov');
});

test('go preset resolves default command, override, report paths, display defaults, and coverage off', async () => {
  const defaultSuite = await resolveSuite(
    'suites:\n  worker:\n    preset: go\n    coverage: {}',
  );
  expect(defaultSuite.runner).toBe('gotestsum');
  expect(defaultSuite.progress).toBeInstanceOf(NoProgressReader);
  expect(defaultSuite.results.adapter.name).toBe('junit');
  expect(defaultSuite.results.path).toBe(outPath('worker-junit.xml'));
  const coverage = measuredCoverageOf(defaultSuite);
  expect(coverage.adapter.name).toBe('go-coverprofile');
  expect(coverage.path).toBe(outPath('worker-coverage.out'));
  const defaultArgs = argvCommandOf(defaultSuite.steps[0].command);
  expect(defaultArgs[0]).toBe('gotestsum');
  expect(defaultArgs).toContain('./...');

  const override = await resolveSuite(
    'suites:\n  worker:\n    preset: go\n    command: [gotestsum, --format, dots, --, ./pkg/...]\n    coverage: {}',
  );
  const goArgs = argvCommandOf(override.steps[0].command);
  const sepIndex = goArgs.indexOf('--');
  expect(
    goArgs.findIndex((arg) => arg.startsWith('--junitfile=')),
  ).toBeLessThan(sepIndex);
  expect(
    goArgs.findIndex((arg) => arg.startsWith('-coverprofile=')),
  ).toBeGreaterThan(sepIndex);

  const off = await resolveSuite('suites:\n  worker:\n    preset: go');
  expect(
    argvCommandOf(off.steps[0].command).some((arg) =>
      arg.startsWith('-coverprofile='),
    ),
  ).toBe(false);
});

test('phpunit preset resolves default command, override, report paths, display defaults, and coverage off', async () => {
  const defaultSuite = await resolveSuite(
    'suites:\n  billing:\n    preset: phpunit\n    coverage: {}',
  );
  expect(defaultSuite.runner).toBe('PHPUnit');
  expect(defaultSuite.progress).toBeInstanceOf(CountRegexReader);
  expect(defaultSuite.progress.read('....  4 / 10 ( 40%)').reading).toEqual({
    kind: 'count',
    done: PHPUNIT_DONE,
    total: PHPUNIT_TOTAL,
    file: null,
  });
  expect(defaultSuite.results.adapter.name).toBe('junit');
  expect(defaultSuite.results.path).toBe(outPath('billing-junit.xml'));
  const coverage = measuredCoverageOf(defaultSuite);
  expect(coverage.adapter.name).toBe('cobertura');
  expect(coverage.path).toBe(outPath('billing-coverage.xml'));
  const defaultArgs = argvCommandOf(defaultSuite.steps[0].command);
  expect(defaultArgs[0]).toBe('vendor/bin/phpunit');
  expect(defaultArgs).toContain('--coverage-cobertura');

  const override = await resolveSuite(
    'suites:\n  billing:\n    preset: phpunit\n    command: [php, vendor/bin/phpunit, --testsuite, Unit]\n    coverage: {}',
  );
  const overrideArgs = argvCommandOf(override.steps[0].command);
  expect(overrideArgs.slice(0, OVERRIDE_PREFIX)).toEqual([
    'php',
    'vendor/bin/phpunit',
    '--testsuite',
    'Unit',
  ]);
  expect(overrideArgs).toContain('--log-junit');
  expect(overrideArgs).toContain('--coverage-cobertura');

  const off = await resolveSuite('suites:\n  billing:\n    preset: phpunit');
  expect(argvCommandOf(off.steps[0].command)).not.toContain(
    '--coverage-cobertura',
  );
});
