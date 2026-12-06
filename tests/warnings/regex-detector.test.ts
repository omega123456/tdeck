import { expect, test } from 'vitest';
import {
  DEFAULT_WARNING_LABEL,
  regexDetector,
} from '../../src/warnings/regex-detector.ts';

test('regexDetector groups matching lines by file and records counts and first message', () => {
  expect(regexDetector.defaultLabel).toBe(DEFAULT_WARNING_LABEL);
  const warnings = regexDetector.detect({
    outputs: [
      {
        file: 'src/a.test.ts',
        output: 'ok line\nWarning: not wrapped in act(first)\nsecond act(x)',
      },
      {
        file: 'src/a.test.ts',
        output: 'Warning: not wrapped in act(second)',
      },
      {
        file: 'src/b.test.ts',
        output: 'clean output',
      },
    ],
    options: { pattern: 'not wrapped in act\\(' },
  });
  expect(warnings).toEqual([
    {
      file: 'src/a.test.ts',
      count: 2,
      firstMessage: 'Warning: not wrapped in act(first)',
    },
  ]);
});

test('regexDetector rejects an invalid regex pattern in its options schema', () => {
  expect(() =>
    regexDetector.detect({ outputs: [], options: { pattern: '[unclosed' } }),
  ).toThrow();
});
