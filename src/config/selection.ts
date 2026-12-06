import type { ScopeInfo, SelectionFilters } from '../model/run.ts';
import {
  didYouMean,
  failed,
  succeeded,
  usageProblem,
  type Outcome,
  type Problem,
} from './problems.ts';
import { Flag } from './settings.ts';

export interface SelectableSuite {
  readonly key: string;
  readonly tags: readonly string[];
}

export interface Selection {
  readonly keys: ReadonlySet<string>;
  readonly scope: ScopeInfo;
}

const FLAG_SEPARATOR = ', ';

const inSuiteFilter = (
  suite: SelectableSuite,
  filters: SelectionFilters,
): boolean => filters.suites.length === 0 || filters.suites.includes(suite.key);

const hasIncludedTag = (
  suite: SelectableSuite,
  filters: SelectionFilters,
): boolean =>
  filters.tags.length === 0 ||
  suite.tags.some((tag) => filters.tags.includes(tag));

const hasExcludedTag = (
  suite: SelectableSuite,
  filters: SelectionFilters,
): boolean => suite.tags.some((tag) => filters.excludeTags.includes(tag));

const isSelected = (
  suite: SelectableSuite,
  filters: SelectionFilters,
): boolean =>
  inSuiteFilter(suite, filters) &&
  hasIncludedTag(suite, filters) &&
  !hasExcludedTag(suite, filters);

interface FilterValues {
  readonly flag: string;
  readonly values: readonly string[];
  readonly known: readonly string[];
  readonly noun: string;
}

const unknownValueProblems = (filter: FilterValues): Problem[] =>
  filter.values
    .filter((value) => !filter.known.includes(value))
    .map((value) =>
      usageProblem({
        flag: filter.flag,
        message: `unknown ${filter.noun} "${value}"`,
        suggestion: didYouMean(value, filter.known),
      }),
    );

function filterProblems(
  suites: readonly SelectableSuite[],
  filters: SelectionFilters,
): Problem[] {
  const keys = suites.map((suite) => suite.key);
  const tags = [...new Set(suites.flatMap((suite) => suite.tags))];
  return [
    { flag: Flag.suite, values: filters.suites, known: keys, noun: 'suite' },
    { flag: Flag.tag, values: filters.tags, known: tags, noun: 'tag' },
    {
      flag: Flag.excludeTag,
      values: filters.excludeTags,
      known: tags,
      noun: 'tag',
    },
  ].flatMap(unknownValueProblems);
}

const activeFlags = (filters: SelectionFilters): string[] =>
  [
    { flag: Flag.suite, values: filters.suites },
    { flag: Flag.tag, values: filters.tags },
    { flag: Flag.excludeTag, values: filters.excludeTags },
  ]
    .filter((filter) => filter.values.length > 0)
    .map((filter) => filter.flag);

const nothingSelectedProblem = (filters: SelectionFilters): Problem =>
  usageProblem({
    flag: activeFlags(filters).join(FLAG_SEPARATOR),
    message: 'no suites match the selection',
  });

export function selectSuites(
  suites: readonly SelectableSuite[],
  filters: SelectionFilters,
): Outcome<Selection> {
  const problems = filterProblems(suites, filters);
  if (problems.length > 0) return failed(problems);
  const selected = suites.filter((suite) => isSelected(suite, filters));
  if (selected.length === 0) return failed([nothingSelectedProblem(filters)]);
  return succeeded({
    keys: new Set(selected.map((suite) => suite.key)),
    scope: {
      selected: selected.length,
      total: suites.length,
      filters: filters,
    },
  });
}
