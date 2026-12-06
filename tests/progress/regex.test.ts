import { expect, test } from 'vitest';
import {
  countReading,
  percentReading,
  plainLine,
} from '../../src/model/progress.ts';
import { MarkerProgressReader } from '../../src/progress/marker.ts';
import {
  NoProgressReader,
  progressReaderFor,
} from '../../src/progress/reader.ts';
import {
  CountRegexReader,
  namedGroupsOf,
  NEXTEST_COUNTER,
  PercentRegexReader,
} from '../../src/progress/regex.ts';

const NEXTEST_DONE = 120;
const NEXTEST_TOTAL = 240;
const PADDED_TOTAL_TWO = 2;
const PADDED_DONE_FIVE = 5;
const PADDED_TOTAL_TEN = 10;
const DONE_WITHOUT_TOTAL = 17;
const PYTEST_PERCENT = 37;

test('the nextest reader is a count regex over ( n/ m) counters', () => {
  const nextest = new CountRegexReader(new RegExp(NEXTEST_COUNTER));
  const line = '        PASS [   0.004s] (120/240) core::sync::works';
  expect(nextest.read(line)).toEqual({
    text: line,
    reading: countReading({ done: NEXTEST_DONE, total: NEXTEST_TOTAL }),
  });
  const paddedOne = '        PASS [   0.004s] ( 1/ 2) core::sync::works';
  expect(nextest.read(paddedOne)).toEqual({
    text: paddedOne,
    reading: countReading({ done: 1, total: PADDED_TOTAL_TWO }),
  });
  const paddedFive = '        PASS [   0.004s] (  5/ 10) core::sync::works';
  expect(nextest.read(paddedFive)).toEqual({
    text: paddedFive,
    reading: countReading({ done: PADDED_DONE_FIVE, total: PADDED_TOTAL_TEN }),
  });
  expect(nextest.read('   Compiling core v0.1.0')).toEqual(
    plainLine('   Compiling core v0.1.0'),
  );
});

test('a count regex without a total group reads done only', () => {
  const gradle = new CountRegexReader(/(?<done>\d+) tests completed/);
  expect(gradle.read('17 tests completed, 2 failed').reading).toEqual(
    countReading({ done: DONE_WITHOUT_TOTAL, total: null }),
  );
});

test('a percent regex reads the percent group', () => {
  const pytest = new PercentRegexReader(/\[\s*(?<percent>\d+)%\]/);
  expect(pytest.read('tests/test_api.py ....  [ 37%]').reading).toEqual(
    percentReading(PYTEST_PERCENT),
  );
});

test('a match whose required group did not take part is plain text', () => {
  const optionalDone = new CountRegexReader(/tests(?: (?<done>\d+))?/);
  expect(optionalDone.read('tests')).toEqual(plainLine('tests'));
  const optionalPercent = new PercentRegexReader(/at(?: (?<percent>\d+)%)?/);
  expect(optionalPercent.read('at')).toEqual(plainLine('at'));
});

test('named groups are listed for config validation', () => {
  expect(namedGroupsOf(new RegExp(NEXTEST_COUNTER))).toEqual(['done', 'total']);
  expect(namedGroupsOf(/no groups/)).toEqual([]);
});

test('each progress setting maps to its reader', () => {
  expect(progressReaderFor('marker')).toBeInstanceOf(MarkerProgressReader);
  expect(progressReaderFor('none')).toBeInstanceOf(NoProgressReader);
  expect(
    progressReaderFor({ regex: NEXTEST_COUNTER, kind: 'count' }),
  ).toBeInstanceOf(CountRegexReader);
  expect(
    progressReaderFor({ regex: '(?<percent>\\d+)%', kind: 'percent' }),
  ).toBeInstanceOf(PercentRegexReader);
  expect(new NoProgressReader().read('anything')).toEqual(
    plainLine('anything'),
  );
});
