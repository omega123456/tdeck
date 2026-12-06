import { expect, test } from 'vitest';
import { builtinsPlugin, createBuiltinRegistries } from '../../src/builtins.ts';
import { CliActionKind, parseFlags } from '../../src/cli/flags.ts';
import { DuplicateRegistrationError } from '../../src/plugins/registry.ts';

const CONCURRENCY_THREE = 3;
const BAIL_AFTER_TWO = 2;

test('createBuiltinRegistries registers all built-in adapters, presets, reporters, and detectors via plugin path', () => {
  const registries = createBuiltinRegistries();
  expect(registries.resultAdapters.names()).toEqual([
    'junit',
    'playwright-json',
    'jest-json',
  ]);
  expect(registries.coverageAdapters.names()).toEqual([
    'istanbul-summary',
    'llvm-json',
    'cobertura',
    'lcov',
    'go-coverprofile',
  ]);
  expect(registries.presets.names()).toEqual([
    'vitest',
    'jest',
    'playwright',
    'nextest',
    'pytest',
    'go',
    'phpunit',
  ]);
  expect(registries.reporters.names()).toEqual([
    'live',
    'plain',
    'github',
    'json-report',
  ]);
  expect(registries.detectors.names()).toEqual(['regex']);
  expect(() => builtinsPlugin(registries)).toThrow(DuplicateRegistrationError);
});

test('parseFlags parses all supported CLI flags including negative booleans and repeatable selectors', () => {
  const parsed = parseFlags([
    '--suite',
    'unit',
    '--suite',
    'api',
    '--tag',
    'fast',
    '--exclude-tag',
    'slow',
    '--concurrency',
    '3',
    '--no-bail',
    '--no-coverage',
    '--reporter',
    'plain',
    '--config',
    'custom.yml',
  ]);
  expect(parsed).toEqual({
    ok: true,
    value: {
      kind: CliActionKind.run,
      configPath: 'custom.yml',
      overrides: {
        selection: {
          suites: ['unit', 'api'],
          tags: ['fast'],
          excludeTags: ['slow'],
        },
        concurrency: CONCURRENCY_THREE,
        bail: false,
        bailAfter: null,
        coverage: false,
        reporter: 'plain',
      },
    },
  });

  const withBailAfter = parseFlags(['--bail-after', '2']);
  expect(withBailAfter).toMatchObject({
    ok: true,
    value: {
      kind: CliActionKind.run,
      overrides: { bail: null, bailAfter: BAIL_AFTER_TWO },
    },
  });
});

test('parseFlags handles help, version, unknown options, missing values, positionals, invalid numbers, and bail conflicts', () => {
  expect(parseFlags(['--help'])).toEqual({
    ok: true,
    value: { kind: CliActionKind.help },
  });
  expect(parseFlags(['--version'])).toEqual({
    ok: true,
    value: { kind: CliActionKind.version },
  });

  const unknown = parseFlags(['--bails']);
  expect(unknown.ok).toBe(false);
  if (!unknown.ok) {
    expect(unknown.problems[0].path).toBe('--bails');
    expect(unknown.problems[0].suggestion).toBe('did you mean "--bail"?');
  }

  const missingValue = parseFlags(['--suite']);
  expect(missingValue.ok).toBe(false);
  if (!missingValue.ok) expect(missingValue.problems[0].path).toBe('--suite');

  const invalid = parseFlags([
    'extra-arg',
    '--concurrency',
    '0',
    '--bail',
    '--bail-after',
    '2',
  ]);
  expect(invalid.ok).toBe(false);
  if (!invalid.ok) {
    expect(invalid.problems.map((problem) => problem.path)).toEqual([
      'extra-arg',
      '--concurrency',
      '--bail-after',
    ]);
  }
});
