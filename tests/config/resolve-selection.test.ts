import { expect, test } from 'vitest';
import type { SelectionFilters } from '../../src/model/run.ts';
import {
  problemsIn,
  problemSummary,
  resolvedValue,
  resolveProject,
  yaml,
} from './project.ts';

const SUITES = yaml(
  'suites:',
  '  unit: { preset: vitest, tags: [fast, js] }',
  '  api: { preset: go, tags: [fast] }',
  '  e2e: { preset: playwright, tags: [slow, js] }',
  '  backend: { preset: nextest, tags: [slow] }',
);

const ALL_SUITES = 4;
const TWO_SUITES = 2;

const selectedBy = async (selection: Partial<SelectionFilters>) => {
  const config = resolvedValue(
    (await resolveProject(SUITES, { selection: selection })).outcome,
  );
  return config.suites.map((suite) => suite.key);
};

test('without filters every suite is selected in config order', async () => {
  const config = resolvedValue((await resolveProject(SUITES)).outcome);
  expect(config.suites.map((suite) => suite.key)).toEqual([
    'unit',
    'api',
    'e2e',
    'backend',
  ]);
  expect(config.scope).toEqual({
    selected: ALL_SUITES,
    total: ALL_SUITES,
    filters: { suites: [], tags: [], excludeTags: [] },
  });
});

test('a suite needs to match --suite, carry a --tag and carry no --exclude-tag', async () => {
  expect(await selectedBy({ tags: ['js'] })).toEqual(['unit', 'e2e']);
  expect(await selectedBy({ tags: ['js'], excludeTags: ['slow'] })).toEqual([
    'unit',
  ]);
  expect(await selectedBy({ suites: ['api', 'e2e'], tags: ['js'] })).toEqual([
    'e2e',
  ]);
  expect(await selectedBy({ suites: ['e2e', 'unit'] })).toEqual([
    'unit',
    'e2e',
  ]);
  expect(await selectedBy({ tags: ['fast', 'slow'] })).toEqual([
    'unit',
    'api',
    'e2e',
    'backend',
  ]);
});

test('scope info records the selected and total counts and the active filters', async () => {
  const config = resolvedValue(
    (await resolveProject(SUITES, { selection: { excludeTags: ['slow'] } }))
      .outcome,
  );
  expect(config.scope).toEqual({
    selected: TWO_SUITES,
    total: ALL_SUITES,
    filters: { suites: [], tags: [], excludeTags: ['slow'] },
  });
});

test('unknown suite names, tags and excluded tags are usage problems with suggestions', async () => {
  const { outcome } = await resolveProject(SUITES, {
    selection: { suites: ['apu'], tags: ['fastt'], excludeTags: ['slw'] },
  });
  const problems = problemsIn(outcome);
  expect(problems.map(problemSummary)).toEqual([
    {
      path: '--suite',
      message: 'unknown suite "apu"',
      suggestion: 'did you mean "api"?',
    },
    {
      path: '--tag',
      message: 'unknown tag "fastt"',
      suggestion: 'did you mean "fast"?',
    },
    {
      path: '--exclude-tag',
      message: 'unknown tag "slw"',
      suggestion: 'did you mean "slow"?',
    },
  ]);
  expect(problems.map((problem) => problem.location.kind)).toEqual([
    'command line',
    'command line',
    'command line',
  ]);
});

test('a selection matching zero suites is a usage problem naming the active flags', async () => {
  const { outcome } = await resolveProject(SUITES, {
    selection: { suites: ['unit'], tags: ['slow'] },
  });
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: '--suite, --tag',
      message: 'no suites match the selection',
      suggestion: null,
    },
  ]);
});

test('unselected suites are still resolved so their mistakes are reported', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  unit: { preset: vitest }',
      '  e2e: { preset: playwrite }',
    ),
    { selection: { suites: ['unit'] } },
  );
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: 'suites.e2e.preset',
      message: 'unknown preset "playwrite"',
      suggestion: 'did you mean "playwright"?',
    },
  ]);
});
