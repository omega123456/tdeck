import { expect, test } from 'vitest';
import {
  allSucceeded,
  closestMatch,
  didYouMean,
  editDistance,
  failed,
  isUsageProblem,
  SourceLines,
  succeeded,
  unknownName,
  usageProblem,
} from '../../src/config/problems.ts';

const KITTEN_TO_SITTING = 3;
const CONFIG_LINE = 7;

test('edit distance counts insertions, deletions and substitutions', () => {
  expect(editDistance('kitten', 'sitting')).toBe(KITTEN_TO_SITTING);
  expect(editDistance('', 'abc')).toBe(KITTEN_TO_SITTING);
  expect(editDistance('vitest', 'vitest')).toBe(0);
  expect(editDistance('vitst', 'vitest')).toBe(1);
});

test('the closest candidate within reach is suggested, case-insensitively', () => {
  const presets = ['vitest', 'jest', 'playwright', 'nextest'];
  expect(closestMatch('vitst', presets)).toBe('vitest');
  expect(closestMatch('NEXTEST', presets)).toBe('nextest');
  expect(closestMatch('cargo', presets)).toBeNull();
  expect(didYouMean('jestt', presets)).toBe('did you mean "jest"?');
  expect(didYouMean('jets', presets)).toBeNull();
  expect(didYouMean('mocha', presets)).toBeNull();
});

test('unknown names are described with their kind and a suggestion', () => {
  expect(
    unknownName({ kind: 'preset', names: () => ['vitest'] }, 'vitst'),
  ).toEqual({
    message: 'unknown preset "vitst"',
    suggestion: 'did you mean "vitest"?',
  });
});

test('source problems carry the file, the line and the dotted path', () => {
  const source = new SourceLines(
    '/project/tdeck.yml',
    new Map([['suites.unit', CONFIG_LINE]]),
  );
  expect(
    source.problemAt({ path: ['suites', 'unit', 'preset'], message: 'bad' }),
  ).toEqual({
    location: { kind: 'source', file: '/project/tdeck.yml', line: CONFIG_LINE },
    path: 'suites.unit.preset',
    message: 'bad',
    suggestion: null,
  });
});

test('usage problems are located on the command line', () => {
  const problem = usageProblem({ flag: '--suite', message: 'unknown suite' });
  expect(isUsageProblem(problem)).toBe(true);
  expect(problem.location).toEqual({ kind: 'command line' });
});

test('outcomes combine only when all succeed', () => {
  const problem = usageProblem({ flag: '--tag', message: 'unknown tag' });
  expect(allSucceeded([succeeded('a'), succeeded('b')])).toEqual(
    succeeded(['a', 'b']),
  );
  expect(allSucceeded([succeeded('a'), failed([problem])])).toEqual(
    failed([problem]),
  );
});
