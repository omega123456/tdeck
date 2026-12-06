import type { ProgressReader } from '../model/progress.ts';
import type { PresetDefaults } from '../plugins/contracts.ts';
import { progressReaderFor } from '../progress/reader.ts';
import {
  COUNT_GROUP,
  namedGroupsOf,
  PERCENT_GROUP,
} from '../progress/regex.ts';
import {
  failed,
  succeeded,
  type Outcome,
  type ProblemDetails,
} from './problems.ts';
import { ProgressSource } from './schema.ts';
import type { SuiteSubject } from './suite-subject.ts';

const REQUIRED_PROGRESS_GROUPS = {
  count: [COUNT_GROUP],
  percent: [PERCENT_GROUP],
};

const FAILURE_LOCATION_GROUPS = ['file', 'line'];

function compiledPattern(source: string): RegExp | null {
  try {
    return new RegExp(source);
  } catch {
    return null;
  }
}

const groupPlaceholder = (group: string): string => `(?<${group}>...)`;

function patternProblem(
  source: string,
  requiredGroups: readonly string[],
): ProblemDetails | null {
  const pattern = compiledPattern(source);
  if (pattern === null) {
    return { message: `invalid regex ${JSON.stringify(source)}` };
  }
  const groups = namedGroupsOf(pattern);
  const missing = requiredGroups.filter((group) => !groups.includes(group));
  if (missing.length === 0) return null;
  return {
    message: `regex needs the named group ${missing.map(groupPlaceholder).join(' and ')}`,
  };
}

export function progressFor(
  subject: SuiteSubject,
  defaults: PresetDefaults | null,
): Outcome<ProgressReader> {
  const progress =
    subject.config.progress ?? defaults?.progress ?? ProgressSource.marker;
  if (typeof progress === 'string') {
    return succeeded(progressReaderFor(progress));
  }
  const problem = patternProblem(
    progress.regex,
    REQUIRED_PROGRESS_GROUPS[progress.kind],
  );
  if (problem !== null) {
    return failed([subject.problem(['progress', 'regex'], problem)]);
  }
  return succeeded(progressReaderFor(progress));
}

export function failureLocationFor(
  subject: SuiteSubject,
  defaults: PresetDefaults | null,
): Outcome<RegExp | null> {
  const source =
    subject.config.failureLocation ?? defaults?.failureLocation ?? null;
  if (source === null) return succeeded(null);
  const problem = patternProblem(source, FAILURE_LOCATION_GROUPS);
  if (problem !== null) {
    return failed([subject.problem(['failureLocation'], problem)]);
  }
  return succeeded(new RegExp(source));
}
