import {
  safeParse,
  type BaseIssue,
  type GenericSchema,
  type InferOutput,
} from 'valibot';
import {
  didYouMean,
  failed,
  inLineOrder,
  succeeded,
  type Outcome,
  type PathSegment,
  type Problem,
  type SourceLines,
} from './problems.ts';
import { KEYS_BY_SHAPE } from './schema.ts';

type Issue = BaseIssue<unknown>;

const UNKNOWN_KEY_EXPECTATION = 'never';
const MISSING_VALUE = 'undefined';
const SUITES_KEY = 'suites';
const SUITE_KEY_POSITION = 1;
const ANY_SUITE = '*';
const ANY_INDEX = '#';

const isUnknownKey = (issue: Issue): boolean =>
  issue.expected === UNKNOWN_KEY_EXPECTATION;

const hasPath = (issue: Issue): boolean => (issue.path?.length ?? 0) > 0;

const isMissingKey = (issue: Issue): boolean =>
  issue.received === MISSING_VALUE && hasPath(issue);

function objectMessage(issue: Issue): string {
  if (isUnknownKey(issue)) return `unknown key ${issue.received}`;
  if (isMissingKey(issue)) return `missing required key ${issue.expected}`;
  return `expected a mapping, got ${issue.received}`;
}

const MESSAGE_BY_ISSUE_TYPE: Readonly<
  Record<string, (issue: Issue) => string>
> = {
  object: objectMessage,
  strict_object: objectMessage,
  loose_object: objectMessage,
  integer: (issue) => `expected a whole number, got ${issue.received}`,
  min_value: (issue) =>
    `expected at least ${issue.requirement}, got ${issue.received}`,
  max_value: (issue) =>
    `expected at most ${issue.requirement}, got ${issue.received}`,
};

const expectationMessage = (issue: Issue): string =>
  `expected ${issue.expected}, got ${issue.received}`;

export const issueMessage = (issue: Issue): string =>
  (MESSAGE_BY_ISSUE_TYPE[issue.type] ?? expectationMessage)(issue);

const pathSegment = (key: unknown): PathSegment =>
  typeof key === 'number' ? key : String(key);

const issueSegments = (issue: Issue): PathSegment[] =>
  (issue.path ?? []).map((item) => pathSegment(item.key));

const isSuiteKeyPosition = (
  segments: readonly PathSegment[],
  index: number,
): boolean => index === SUITE_KEY_POSITION && segments[0] === SUITES_KEY;

function shapeSegment(
  segments: readonly PathSegment[],
  index: number,
): PathSegment {
  if (typeof segments[index] === 'number') return ANY_INDEX;
  if (isSuiteKeyPosition(segments, index)) return ANY_SUITE;
  return segments[index];
}

const shapeOf = (segments: readonly PathSegment[]): string =>
  [...segments.keys()].map((index) => shapeSegment(segments, index)).join('.');

export interface IssueSite {
  readonly source: SourceLines;
  readonly prefix: readonly PathSegment[];
  readonly knownKeys?: readonly string[];
}

function validKeysAt(
  parent: readonly PathSegment[],
  site: IssueSite,
): readonly string[] {
  const shapeKeys = KEYS_BY_SHAPE.get(shapeOf(parent)) ?? [];
  const isSiteRoot = parent.length === site.prefix.length;
  if (!isSiteRoot) return shapeKeys;
  return site.knownKeys ?? shapeKeys;
}

function unknownKeySuggestion(
  issue: Issue,
  segments: readonly PathSegment[],
  site: IssueSite,
): string | null {
  if (!isUnknownKey(issue)) return null;
  const validKeys = validKeysAt(segments.slice(0, -1), site);
  return didYouMean(String(issue.input), validKeys);
}

const problemFromIssue = (issue: Issue, site: IssueSite): Problem => {
  const segments = [...site.prefix, ...issueSegments(issue)];
  return site.source.problemAt({
    path: segments,
    message: issue.message,
    suggestion: unknownKeySuggestion(issue, segments, site),
  });
};

export function validateAgainst<TSchema extends GenericSchema>(
  schema: TSchema,
  input: unknown,
  site: IssueSite,
): Outcome<InferOutput<TSchema>> {
  const result = safeParse(schema, input, { message: issueMessage });
  if (result.success) return succeeded(result.output);
  return failed(
    inLineOrder(result.issues.map((issue) => problemFromIssue(issue, site))),
  );
}
