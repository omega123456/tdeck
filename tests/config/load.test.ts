import { expect, test } from 'vitest';
import { parseConfig } from '../../src/config/load.ts';
import type { LoadedConfig } from '../../src/config/load.ts';
import type { Outcome } from '../../src/config/problems.ts';
import { problemsIn, yaml } from './project.ts';

const YAML_FILE = '/project/tdeck.yml';
const JSON_FILE = '/project/tdeck.json';
const SUITE_LINE = 2;
const CONCURRENCY_LINE = 2;
const COMMAND_LINE = 4;
const UNTERMINATED_LIST_LINE = 3;
const DUPLICATE_KEY_LINE = 2;

function loaded(outcome: Outcome<LoadedConfig>): LoadedConfig {
  if (!outcome.ok) throw new Error(JSON.stringify(outcome.problems));
  return outcome.value;
}

test('YAML keeps the line of every key and list item by dotted path', () => {
  const config = loaded(
    parseConfig(
      YAML_FILE,
      yaml(
        'title: myapp',
        'suites:',
        '  frontend:',
        '    preset: vitest',
        '    warnings:',
        '      - label: act',
        '        pattern: "act\\\\("',
        '      - detector: slow',
      ),
    ),
  );
  expect(config.dir).toBe('/project');
  const lineOf = (...segments: (string | number)[]) =>
    config.source.lineOf(segments);
  expect({
    title: lineOf('title'),
    preset: lineOf('suites', 'frontend', 'preset'),
    firstRule: lineOf('suites', 'frontend', 'warnings', 0),
    pattern: lineOf('suites', 'frontend', 'warnings', 0, 'pattern'),
    secondRule: lineOf('suites', 'frontend', 'warnings', 1, 'detector'),
  }).toEqual({ title: 1, preset: 4, firstRule: 6, pattern: 7, secondRule: 8 });
  expect(config.data).toEqual({
    title: 'myapp',
    suites: {
      frontend: {
        preset: 'vitest',
        warnings: [{ label: 'act', pattern: 'act\\(' }, { detector: 'slow' }],
      },
    },
  });
});

test('a missing path falls back to the line of its nearest ancestor', () => {
  const config = loaded(
    parseConfig(YAML_FILE, yaml('suites:', '  unit:', '    tags: [fast]')),
  );
  expect(config.source.lineOf(['suites', 'unit', 'results', 'format'])).toBe(
    SUITE_LINE,
  );
  expect(config.source.lineOf(['outputDir'])).toBeNull();
});

test('JSON is parsed by the same parser and keeps line numbers', () => {
  const config = loaded(
    parseConfig(
      JSON_FILE,
      [
        '{',
        '\t"concurrency": "two",',
        '\t"suites": {',
        '\t\t"unit": { "command": ["node", "test.js"] }',
        '\t}',
        '}',
        '',
      ].join('\n'),
    ),
  );
  expect(config.source.lineOf(['concurrency'])).toBe(CONCURRENCY_LINE);
  expect(config.source.lineOf(['suites', 'unit', 'command', 1])).toBe(
    COMMAND_LINE,
  );
  expect(config.data).toEqual({
    concurrency: 'two',
    suites: { unit: { command: ['node', 'test.js'] } },
  });
});

test('syntax errors become problems with the line they occur on', () => {
  const problems = problemsIn(
    parseConfig(YAML_FILE, yaml('suites:', '  unit: [a, b', 'title: x')),
  );
  expect(problems.length).toBeGreaterThan(0);
  expect(problems[0]).toMatchObject({
    location: { kind: 'source', file: YAML_FILE },
    path: '',
    suggestion: null,
  });
  expect(problems[0].message).not.toMatch(/at line \d+/);
  expect(problems[0].location).toHaveProperty('line', UNTERMINATED_LIST_LINE);
});

test('duplicate keys are syntax problems', () => {
  const problems = problemsIn(
    parseConfig(YAML_FILE, yaml('title: a', 'title: b')),
  );
  expect(problems.map((problem) => problem.location)).toEqual([
    { kind: 'source', file: YAML_FILE, line: DUPLICATE_KEY_LINE },
  ]);
});
