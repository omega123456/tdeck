import { didYouMean, failed, succeeded, usageProblem, } from "./problems.js";
import { Flag } from "./settings.js";
const FLAG_SEPARATOR = ', ';
const inSuiteFilter = (suite, filters) => filters.suites.length === 0 || filters.suites.includes(suite.key);
const hasIncludedTag = (suite, filters) => filters.tags.length === 0 ||
    suite.tags.some((tag) => filters.tags.includes(tag));
const hasExcludedTag = (suite, filters) => suite.tags.some((tag) => filters.excludeTags.includes(tag));
const isSelected = (suite, filters) => inSuiteFilter(suite, filters) &&
    hasIncludedTag(suite, filters) &&
    !hasExcludedTag(suite, filters);
const unknownValueProblems = (filter) => filter.values
    .filter((value) => !filter.known.includes(value))
    .map((value) => usageProblem({
    flag: filter.flag,
    message: `unknown ${filter.noun} "${value}"`,
    suggestion: didYouMean(value, filter.known),
}));
function filterProblems(suites, filters) {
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
const activeFlags = (filters) => [
    { flag: Flag.suite, values: filters.suites },
    { flag: Flag.tag, values: filters.tags },
    { flag: Flag.excludeTag, values: filters.excludeTags },
]
    .filter((filter) => filter.values.length > 0)
    .map((filter) => filter.flag);
const nothingSelectedProblem = (filters) => usageProblem({
    flag: activeFlags(filters).join(FLAG_SEPARATOR),
    message: 'no suites match the selection',
});
export function selectSuites(suites, filters) {
    const problems = filterProblems(suites, filters);
    if (problems.length > 0)
        return failed(problems);
    const selected = suites.filter((suite) => isSelected(suite, filters));
    if (selected.length === 0)
        return failed([nothingSelectedProblem(filters)]);
    return succeeded({
        keys: new Set(selected.map((suite) => suite.key)),
        scope: {
            selected: selected.length,
            total: suites.length,
            filters: filters,
        },
    });
}
