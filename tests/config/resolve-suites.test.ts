import {
  integer,
  maxValue,
  minValue,
  number,
  pipe,
  strictObject,
} from 'valibot';
import { expect, test } from 'vitest';
import { defineDetector } from '../../src/plugins/contracts.ts';
import { MarkerProgressReader } from '../../src/progress/marker.ts';
import { NoProgressReader } from '../../src/progress/reader.ts';
import {
  CountRegexReader,
  PercentRegexReader,
} from '../../src/progress/regex.ts';
import {
  problemsIn,
  problemSummary,
  resolvedValue,
  resolveProject,
  suiteNamed,
  yaml,
} from './project.ts';
import { fakeRegistries } from '../fakes.ts';

const THRESHOLD_MS = 500;
const MAX_RETRIES = 10;

test('display fields default from the key, the preset and the command', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  frontend: { preset: vitest, tags: [unit], exclusive: true }',
      '  custom: { preset: vitest, name: Web, runner: Vite }',
      '  make:',
      '    command: "make -j4 test"',
      '    results: { format: junit, path: out.xml }',
    ),
  );
  const config = resolvedValue(outcome);
  expect(
    config.suites.map((suite) => ({
      key: suite.key,
      name: suite.name,
      runner: suite.runner,
      tags: suite.tags,
      exclusive: suite.exclusive,
    })),
  ).toEqual([
    {
      key: 'frontend',
      name: 'frontend',
      runner: 'Vitest',
      tags: ['unit'],
      exclusive: true,
    },
    { key: 'custom', name: 'Web', runner: 'Vite', tags: [], exclusive: false },
    { key: 'make', name: 'make', runner: 'make', tags: [], exclusive: false },
  ]);
});

test('progress comes from the suite, then the preset, then the marker protocol', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  backend: { preset: nextest }',
      '  api: { preset: go }',
      '  py:',
      '    preset: go',
      '    progress: { regex: "\\\\[\\\\s*(?<percent>\\\\d+)%\\\\]", kind: percent }',
      '  bare:',
      '    command: [make]',
      '    results: { format: junit, path: out.xml }',
    ),
  );
  const config = resolvedValue(outcome);
  expect(suiteNamed(config, 'backend').progress).toBeInstanceOf(
    CountRegexReader,
  );
  expect(suiteNamed(config, 'api').progress).toBeInstanceOf(NoProgressReader);
  expect(suiteNamed(config, 'py').progress).toBeInstanceOf(PercentRegexReader);
  expect(suiteNamed(config, 'bare').progress).toBeInstanceOf(
    MarkerProgressReader,
  );
});

test('progress and failure-location regexes must compile and name their groups', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  broken:',
      '    preset: vitest',
      '    progress: { regex: "(unclosed", kind: count }',
      '    failureLocation: "(?<file>\\\\S+)"',
      '  groupless:',
      '    preset: vitest',
      '    progress: { regex: "(?<done>\\\\d+)%", kind: percent }',
      '    failureLocation: "[oops"',
    ),
  );
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: 'suites.broken.progress.regex',
      message: 'invalid regex "(unclosed"',
      suggestion: null,
    },
    {
      path: 'suites.broken.failureLocation',
      message: 'regex needs the named group (?<line>...)',
      suggestion: null,
    },
    {
      path: 'suites.groupless.progress.regex',
      message: 'regex needs the named group (?<percent>...)',
      suggestion: null,
    },
    {
      path: 'suites.groupless.failureLocation',
      message: 'invalid regex "[oops"',
      suggestion: null,
    },
  ]);
});

test('failure locations come from the suite or the preset', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  api: { preset: go }',
      '  java:',
      '    preset: vitest',
      '    failureLocation: "at (?<file>[\\\\w/.]+\\\\.java):(?<line>\\\\d+)"',
      '  web: { preset: vitest }',
    ),
  );
  const config = resolvedValue(outcome);
  expect(suiteNamed(config, 'api').failureLocation?.source).toBe(
    '(?<file>\\S+\\.go):(?<line>\\d+)',
  );
  expect(
    suiteNamed(config, 'java').failureLocation?.exec('at src/A.java:12')
      ?.groups,
  ).toEqual({ file: 'src/A.java', line: '12' });
  expect(suiteNamed(config, 'web').failureLocation).toBeNull();
});

test('warning rules resolve to the regex detector or a registered detector with validated options', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  frontend:',
      '    preset: vitest',
      '    warnings:',
      '      - label: React act(...) not wrapped',
      '        pattern: "not wrapped in act\\\\("',
      '      - detector: slow-tests',
      '        options: { thresholdMs: 500 }',
      '      - detector: slow-tests',
      '        label: Sluggish',
      '        options: { thresholdMs: 500 }',
    ),
  );
  const rules = suiteNamed(resolvedValue(outcome), 'frontend').warnings;
  expect(
    rules.map((rule) => ({
      detector: rule.detector.name,
      label: rule.label,
      options: rule.options,
    })),
  ).toEqual([
    {
      detector: 'regex',
      label: 'React act(...) not wrapped',
      options: { pattern: 'not wrapped in act\\(' },
    },
    {
      detector: 'slow-tests',
      label: 'Slow tests',
      options: { thresholdMs: THRESHOLD_MS },
    },
    {
      detector: 'slow-tests',
      label: 'Sluggish',
      options: { thresholdMs: THRESHOLD_MS },
    },
  ]);
});

test('unknown detectors and invalid detector options are reported alongside preset problems', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  frontend:',
      '    preset: vitst',
      '    warnings:',
      '      - detector: slow-test',
      '      - detector: slow-tests',
      '        options: { thresholdMs: fast }',
    ),
  );
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: 'suites.frontend.preset',
      message: 'unknown preset "vitst"',
      suggestion: 'did you mean "vitest"?',
    },
    {
      path: 'suites.frontend.warnings.0.detector',
      message: 'unknown warning detector "slow-test"',
      suggestion: 'did you mean "slow-tests"?',
    },
    {
      path: 'suites.frontend.warnings.1.options.thresholdMs',
      message: 'expected number, got "fast"',
      suggestion: null,
    },
  ]);
});

test('warning problems are reported for a suite whose preset is valid', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  frontend:',
      '    preset: vitest',
      '    warnings: [{ detector: missing }]',
    ),
  );
  expect(problemsIn(outcome).map((problem) => problem.path)).toEqual([
    'suites.frontend.warnings.0.detector',
  ]);
});

test('plugin option schemas without their own messages get readable range messages', async () => {
  const registries = fakeRegistries();
  registries.detectors.register(
    defineDetector({
      name: 'bounded',
      optionsSchema: strictObject({
        retries: pipe(number(), integer(), minValue(1), maxValue(MAX_RETRIES)),
        budget: pipe(number(), minValue(1)),
        ceiling: pipe(number(), maxValue(MAX_RETRIES)),
      }),
      defaultLabel: 'bounded',
      detect: () => [],
    }),
  );
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  unit:',
      '    preset: vitest',
      '    warnings:',
      '      - detector: bounded',
      '        options: { retries: 2.5, budget: 0, ceiling: 11 }',
    ),
    { registries: registries },
  );
  expect(problemsIn(outcome).map((problem) => problem.message)).toEqual([
    'expected a whole number, got 2.5',
    'expected at least 1, got 0',
    'expected at most 10, got 11',
  ]);
});
