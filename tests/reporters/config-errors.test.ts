import { expect, test } from 'vitest';
import {
  directoryProblem,
  LocationKind,
  usageProblem,
  type Problem,
} from '../../src/config/problems.ts';
import { Charset } from '../../src/plugins/contracts.ts';
import {
  presentConfigErrors,
  renderConfigErrors,
} from '../../src/reporters/view/config-errors.ts';
import {
  plainPainter,
  renderStyledLine,
} from '../../src/reporters/view/format.ts';
import { glyphsFor } from '../../src/reporters/view/glyphs.ts';
import { FakeStream } from '../builders.ts';

const LINE_14 = 14;
const LINE_22 = 22;
const TWELVE_PROBLEMS = 12;

const CONFIG_PROBLEMS: readonly Problem[] = [
  {
    location: {
      kind: LocationKind.source,
      file: '/project/tdeck.yml',
      line: LINE_14,
    },
    path: 'suites.frontend.preset',
    message: 'unknown preset "vitst"',
    suggestion: 'did you mean "vitest"?',
  },
  {
    location: {
      kind: LocationKind.source,
      file: '/project/tdeck.yml',
      line: LINE_22,
    },
    path: 'concurrency',
    message: 'expected a whole number, got "two"',
    suggestion: null,
  },
];

const renderPlain = (problems: readonly Problem[], charset: Charset) =>
  renderConfigErrors(problems, {
    cwd: '/project',
    glyphs: glyphsFor(charset),
  }).map((line) => renderStyledLine(line, plainPainter));

test('config error block matches wireframe exactly in Unicode and ASCII', () => {
  expect(renderPlain(CONFIG_PROBLEMS, Charset.unicode)).toEqual([
    '  ✖ Config error   tdeck.yml   2 problems',
    '',
    '  tdeck.yml:14   suites.frontend.preset',
    '      unknown preset "vitst", did you mean "vitest"?',
    '  tdeck.yml:22   concurrency',
    '      expected a whole number, got "two"',
    '',
    '  No tests were run. Fix the config and run again.   exit 2',
  ]);

  const ascii = renderPlain(CONFIG_PROBLEMS, Charset.ascii);
  expect(ascii[0]).toBe('  x Config error   tdeck.yml   2 problems');
});

test('usage error block and directory not-found problem format correctly and cap at 10 problems', () => {
  const usage = renderPlain(
    [
      usageProblem({
        flag: '--suite',
        message: 'unknown suite "web"',
        suggestion: 'did you mean "frontend"?',
      }),
    ],
    Charset.unicode,
  );
  expect(usage).toEqual([
    '  ✖ Usage error   command line   1 problem',
    '',
    '  command line   --suite',
    '      unknown suite "web", did you mean "frontend"?',
    '',
    '  No tests were run. Fix the command line and run again.   exit 2',
  ]);

  const missing = renderPlain(
    [
      directoryProblem({
        dir: '/project',
        message: 'no tdeck.yml, tdeck.yaml or tdeck.json found here or above',
      }),
    ],
    Charset.unicode,
  );
  expect(missing[0]).toBe('  ✖ Config error   /project   1 problem');
  expect(missing[2]).toBe('  /project');

  const many: Problem[] = Array.from(
    { length: TWELVE_PROBLEMS },
    (_item, index) =>
      usageProblem({ flag: `--flag-${index}`, message: `bad value ${index}` }),
  );
  const capped = renderPlain(many, Charset.unicode);
  expect(capped).toContain('  +2 more problems');
});

test('presentConfigErrors writes stderr block and emits stdout ::error lines under GitHub Actions', () => {
  const stdout = new FakeStream({ isTTY: false, columns: 80, rows: 24 });
  const stderr = new FakeStream({ isTTY: false, columns: 80, rows: 24 });
  presentConfigErrors({
    problems: CONFIG_PROBLEMS,
    cwd: '/project',
    stdout: stdout,
    stderr: stderr,
    env: { GITHUB_ACTIONS: 'true' },
    charset: Charset.unicode,
  });
  expect(stderr.output).toContain('Config error   tdeck.yml   2 problems');
  expect(stdout.output.trimEnd().split('\n')).toEqual([
    '::error file=tdeck.yml,line=14,title=Config error::suites.frontend.preset: unknown preset "vitst", did you mean "vitest"?',
    '::error file=tdeck.yml,line=22,title=Config error::concurrency: expected a whole number, got "two"',
  ]);
});
