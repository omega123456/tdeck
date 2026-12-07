import { safeParse, } from 'valibot';
import { didYouMean, failed, inLineOrder, succeeded, } from "./problems.js";
import { KEYS_BY_SHAPE } from "./schema.js";
const UNKNOWN_KEY_EXPECTATION = 'never';
const MISSING_VALUE = 'undefined';
const SUITES_KEY = 'suites';
const SUITE_KEY_POSITION = 1;
const ANY_SUITE = '*';
const ANY_INDEX = '#';
const isUnknownKey = (issue) => issue.expected === UNKNOWN_KEY_EXPECTATION;
const hasPath = (issue) => (issue.path?.length ?? 0) > 0;
const isMissingKey = (issue) => issue.received === MISSING_VALUE && hasPath(issue);
function objectMessage(issue) {
    if (isUnknownKey(issue))
        return `unknown key ${issue.received}`;
    if (isMissingKey(issue))
        return `missing required key ${issue.expected}`;
    return `expected a mapping, got ${issue.received}`;
}
const MESSAGE_BY_ISSUE_TYPE = {
    object: objectMessage,
    strict_object: objectMessage,
    loose_object: objectMessage,
    integer: (issue) => `expected a whole number, got ${issue.received}`,
    min_value: (issue) => `expected at least ${issue.requirement}, got ${issue.received}`,
    max_value: (issue) => `expected at most ${issue.requirement}, got ${issue.received}`,
};
const expectationMessage = (issue) => `expected ${issue.expected}, got ${issue.received}`;
export const issueMessage = (issue) => (MESSAGE_BY_ISSUE_TYPE[issue.type] ?? expectationMessage)(issue);
const pathSegment = (key) => typeof key === 'number' ? key : String(key);
const issueSegments = (issue) => (issue.path ?? []).map((item) => pathSegment(item.key));
const isSuiteKeyPosition = (segments, index) => index === SUITE_KEY_POSITION && segments[0] === SUITES_KEY;
function shapeSegment(segments, index) {
    if (typeof segments[index] === 'number')
        return ANY_INDEX;
    if (isSuiteKeyPosition(segments, index))
        return ANY_SUITE;
    return segments[index];
}
const shapeOf = (segments) => [...segments.keys()].map((index) => shapeSegment(segments, index)).join('.');
function validKeysAt(parent, site) {
    const shapeKeys = KEYS_BY_SHAPE.get(shapeOf(parent)) ?? [];
    const isSiteRoot = parent.length === site.prefix.length;
    if (!isSiteRoot)
        return shapeKeys;
    return site.knownKeys ?? shapeKeys;
}
function unknownKeySuggestion(issue, segments, site) {
    if (!isUnknownKey(issue))
        return null;
    const validKeys = validKeysAt(segments.slice(0, -1), site);
    return didYouMean(String(issue.input), validKeys);
}
const problemFromIssue = (issue, site) => {
    const segments = [...site.prefix, ...issueSegments(issue)];
    return site.source.problemAt({
        path: segments,
        message: issue.message,
        suggestion: unknownKeySuggestion(issue, segments, site),
    });
};
export function validateAgainst(schema, input, site) {
    const result = safeParse(schema, input, { message: issueMessage });
    if (result.success)
        return succeeded(result.output);
    return failed(inLineOrder(result.issues.map((issue) => problemFromIssue(issue, site))));
}
