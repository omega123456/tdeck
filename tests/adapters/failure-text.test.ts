import { expect, test } from 'vitest';
import {
  findLocation,
  messageLines,
  textLines,
} from '../../src/adapters/failure-text.ts';
import { sameHostPath } from '../fakes.ts';

const LOCATION_CONTEXT = {
  cwd: '/project',
  projectRoot: '/project',
  toHost: sameHostPath,
  failureLocation: null,
};

test('findLocation extracts file and line from generic paths and strips ANSI', () => {
  const sample =
    'AssertionError: boom\n  \x1b[31m❯ src/tests/sample.test.ts:42:17\x1b[39m';
  expect(findLocation(sample, LOCATION_CONTEXT)).toEqual({
    file: 'src/tests/sample.test.ts',
    line: 42,
  });
});

test('findLocation resolves paths relative to cwd against projectRoot', () => {
  const sample = 'panicked at tests/integration/ipc.rs:50:6:';
  expect(
    findLocation(sample, {
      cwd: '/project/src-tauri',
      projectRoot: '/project',
      toHost: sameHostPath,
      failureLocation: null,
    }),
  ).toEqual({
    file: 'src-tauri/tests/integration/ipc.rs',
    line: 50,
  });
});

test('findLocation honours a custom failureLocation regex with named groups', () => {
  const sample = 'java.lang.AssertionError at com/example/AppTest.java:88';
  expect(
    findLocation(sample, {
      ...LOCATION_CONTEXT,
      failureLocation: /at (?<file>[\w/.]+\.java):(?<line>\d+)/,
    }),
  ).toEqual({
    file: 'com/example/AppTest.java',
    line: 88,
  });
});

test('findLocation returns null when no location matches', () => {
  expect(
    findLocation('plain failure with no file', LOCATION_CONTEXT),
  ).toBeNull();
});

test('messageLines filters noise lines and blank lines while stripping ANSI', () => {
  const raw = [
    '\x1b[31mAssertionError: expected 2 to be 3\x1b[39m',
    '',
    '  ❯ src/sample.test.ts:12:4',
    '  at Object.toBe (src/sample.test.ts:12:4)',
    "thread 'worker' panicked at src/lib.rs:5:1",
    'note: run with `RUST_BACKTRACE=1` to display a backtrace',
    'Expected: 3',
    'Received: 2',
  ].join('\n');
  expect(messageLines(raw)).toEqual([
    'AssertionError: expected 2 to be 3',
    'Expected: 3',
    'Received: 2',
  ]);
  expect(textLines('  alpha  \r\n  beta  ')).toEqual(['alpha', 'beta']);
});
