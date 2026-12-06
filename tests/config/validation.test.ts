import { expect, test } from 'vitest';
import { problemsIn, problemSummary, resolveProject, yaml } from './project.ts';

const CONCURRENCY_LINE = 2;
const PRESET_LINE = 4;

const problemsOf = async (configText: string, configName?: string) =>
  problemsIn(
    (await resolveProject(configText, { configName: configName })).outcome,
  ).map(problemSummary);

test('a wrong type in JSON names the file, line, path and what was expected', async () => {
  const { root, outcome } = await resolveProject(
    [
      '{',
      '  "concurrency": "two",',
      '  "suites": { "unit": { "command": ["node", "test.js"] } }',
      '}',
      '',
    ].join('\n'),
    { configName: 'tdeck.json' },
  );
  expect(problemsIn(outcome)).toEqual([
    {
      location: {
        kind: 'source',
        file: `${root}/tdeck.json`,
        line: CONCURRENCY_LINE,
      },
      path: 'concurrency',
      message: 'expected a whole number, got "two"',
      suggestion: null,
    },
  ]);
});

test('unknown keys get did-you-mean suggestions from the valid keys', async () => {
  const { root, outcome } = await resolveProject(
    yaml(
      'cocurrency: 2',
      'suites:',
      '  unit:',
      '    prset: vitest',
      '    coverage: { gatez: { lines: 90 } }',
    ),
  );
  const problems = problemsIn(outcome);
  expect(problems.map(problemSummary)).toEqual([
    {
      path: 'cocurrency',
      message: 'unknown key "cocurrency"',
      suggestion: 'did you mean "concurrency"?',
    },
    {
      path: 'suites.unit.prset',
      message: 'unknown key "prset"',
      suggestion: 'did you mean "preset"?',
    },
    {
      path: 'suites.unit.coverage.gatez',
      message: 'unknown key "gatez"',
      suggestion: 'did you mean "gates"?',
    },
  ]);
  expect(problems[1].location).toEqual({
    kind: 'source',
    file: `${root}/tdeck.yml`,
    line: PRESET_LINE,
  });
});

test('missing and empty suites are config problems', async () => {
  expect(await problemsOf(yaml('title: x'))).toEqual([
    {
      path: 'suites',
      message: 'missing required key "suites"',
      suggestion: null,
    },
  ]);
  expect(await problemsOf(yaml('suites: {}'))).toEqual([
    {
      path: 'suites',
      message: 'expected at least one suite, got 0',
      suggestion: null,
    },
  ]);
  expect(await problemsOf(yaml(''))).toEqual([
    { path: '', message: 'expected a mapping, got null', suggestion: null },
  ]);
});

test('field values are checked against their expected shapes', async () => {
  const problems = await problemsOf(
    yaml(
      'bail: 0',
      'bailMode: later',
      'suites:',
      '  bad/key: { command: [x] }',
      '  unit:',
      '    command: 5',
      '    env: { PORT: 3000 }',
      '    coverage: { gates: { lines: 120 } }',
      '    progress: sometimes',
      '    warnings: [{ label: only }]',
    ),
  );
  expect(problems.map((problem) => [problem.path, problem.message])).toEqual([
    ['bail', 'expected a number of at least 1, got 0'],
    ['bailMode', 'expected ("cancel" | "wait"), got "later"'],
    [
      'suites.bad/key',
      'expected a suite key made of letters, digits, ".", "_" or "-", got "bad/key"',
    ],
    [
      'suites.unit.command',
      'expected a command as an argument list or a string, got 5',
    ],
    [
      'suites.unit.env.PORT',
      'expected a string (quote numbers and booleans), got 3000',
    ],
    [
      'suites.unit.coverage.gates.lines',
      'expected a percentage from 0 to 100, got 120',
    ],
    [
      'suites.unit.progress',
      'expected marker, none or { regex, kind }, got "sometimes"',
    ],
    [
      'suites.unit.warnings.0',
      'expected { label, pattern } or { detector, label, options }, got Object',
    ],
  ]);
});
