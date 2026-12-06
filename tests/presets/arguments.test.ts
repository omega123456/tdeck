import { expect, test } from 'vitest';
import {
  appendPassthrough,
  insertOptions,
  placeReportArguments,
} from '../../src/presets/arguments.ts';

test('report options go before the first -- or at the end when there is none', () => {
  expect(insertOptions(['vitest', 'run'], ['--reporter=junit'])).toEqual([
    'vitest',
    'run',
    '--reporter=junit',
  ]);
  expect(
    insertOptions(
      ['gotestsum', '--', './...', '--', 'x'],
      ['--junitfile=j.xml'],
    ),
  ).toEqual(['gotestsum', '--junitfile=j.xml', '--', './...', '--', 'x']);
});

test('passthrough arguments go after --, which is added when absent', () => {
  expect(appendPassthrough(['gotestsum', '--', './...'], ['-cover'])).toEqual([
    'gotestsum',
    '--',
    './...',
    '-cover',
  ]);
  expect(appendPassthrough(['gotestsum'], ['-cover'])).toEqual([
    'gotestsum',
    '--',
    '-cover',
  ]);
  expect(appendPassthrough(['gotestsum'], [])).toEqual(['gotestsum']);
});

test('options and passthrough arguments are placed together', () => {
  expect(
    placeReportArguments(['gotestsum', '--', './...'], {
      options: ['--junitfile=j.xml'],
      passthrough: ['-coverprofile=c.out'],
    }),
  ).toEqual([
    'gotestsum',
    '--junitfile=j.xml',
    '--',
    './...',
    '-coverprofile=c.out',
  ]);
});
