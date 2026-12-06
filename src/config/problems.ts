export const LocationKind = {
  source: 'source',
  commandLine: 'command line',
  directory: 'directory',
} as const;

export interface SourceLocation {
  readonly kind: typeof LocationKind.source;
  readonly file: string;
  readonly line: number | null;
}

export interface CommandLineLocation {
  readonly kind: typeof LocationKind.commandLine;
}

export interface DirectoryLocation {
  readonly kind: typeof LocationKind.directory;
  readonly dir: string;
}

export type ProblemLocation =
  SourceLocation | CommandLineLocation | DirectoryLocation;

export interface Problem {
  readonly location: ProblemLocation;
  readonly path: string;
  readonly message: string;
  readonly suggestion: string | null;
}

export type Outcome<TValue> =
  | { readonly ok: true; readonly value: TValue }
  | { readonly ok: false; readonly problems: readonly Problem[] };

export const succeeded = <TValue>(value: TValue): Outcome<TValue> => ({
  ok: true,
  value: value,
});

export const failed = <TValue>(
  problems: readonly Problem[],
): Outcome<TValue> => ({ ok: false, problems: problems });

export type PathSegment = string | number;

const PATH_SEPARATOR = '.';

export const dottedPath = (segments: readonly PathSegment[]): string =>
  segments.join(PATH_SEPARATOR);

export interface ProblemDetails {
  readonly message: string;
  readonly suggestion?: string | null;
}

export interface SourceProblemDetails extends ProblemDetails {
  readonly path: readonly PathSegment[];
}

export class SourceLines {
  readonly file: string;
  readonly #lines: ReadonlyMap<string, number>;

  constructor(file: string, lines: ReadonlyMap<string, number>) {
    this.file = file;
    this.#lines = lines;
  }

  lineOf(segments: readonly PathSegment[]): number | null {
    const lengthsLongestFirst = [...segments.keys()].map(
      (index) => segments.length - index,
    );
    const line = lengthsLongestFirst
      .map((length) => this.#lines.get(dottedPath(segments.slice(0, length))))
      .find((candidate) => candidate !== undefined);
    return line ?? null;
  }

  problemAt(details: SourceProblemDetails): Problem {
    return {
      location: {
        kind: LocationKind.source,
        file: this.file,
        line: this.lineOf(details.path),
      },
      path: dottedPath(details.path),
      message: details.message,
      suggestion: details.suggestion ?? null,
    };
  }
}

export interface UsageProblemDetails extends ProblemDetails {
  readonly flag: string;
}

export const usageProblem = (details: UsageProblemDetails): Problem => ({
  location: { kind: LocationKind.commandLine },
  path: details.flag,
  message: details.message,
  suggestion: details.suggestion ?? null,
});

export interface DirectoryProblemDetails extends ProblemDetails {
  readonly dir: string;
}

export const directoryProblem = (
  details: DirectoryProblemDetails,
): Problem => ({
  location: { kind: LocationKind.directory, dir: details.dir },
  path: '',
  message: details.message,
  suggestion: details.suggestion ?? null,
});

const sourceLineOf = (problem: Problem): number => {
  if (problem.location.kind !== LocationKind.source) return Infinity;
  return problem.location.line ?? Infinity;
};

export const inLineOrder = (problems: readonly Problem[]): Problem[] =>
  problems.toSorted((left, right) => sourceLineOf(left) - sourceLineOf(right));

export const isUsageProblem = (problem: Problem): boolean =>
  problem.location.kind === LocationKind.commandLine;

const distanceRow = (
  above: readonly number[],
  leftCharacter: string,
  rightCharacters: readonly string[],
): number[] =>
  rightCharacters.reduce(
    (row, rightCharacter, rightIndex) => {
      const substitutionCost = leftCharacter === rightCharacter ? 0 : 1;
      const deletion = above[rightIndex + 1] + 1;
      const insertion = row[rightIndex] + 1;
      const substitution = above[rightIndex] + substitutionCost;
      return [...row, Math.min(deletion, insertion, substitution)];
    },
    [above[0] + 1],
  );

export const editDistance = (left: string, right: string): number => {
  const rightCharacters = [...right];
  const firstRow = [...Array(rightCharacters.length + 1).keys()];
  const lastRow = [...left].reduce(
    (above, leftCharacter) =>
      distanceRow(above, leftCharacter, rightCharacters),
    firstRow,
  );
  return lastRow[rightCharacters.length];
};

const CHARACTERS_PER_ALLOWED_EDIT = 3;

const allowedDistance = (name: string): number =>
  Math.max(1, Math.round(name.length / CHARACTERS_PER_ALLOWED_EDIT));

interface RankedCandidate {
  readonly candidate: string;
  readonly distance: number;
}

const rank = (name: string, candidate: string): RankedCandidate => ({
  candidate: candidate,
  distance: editDistance(name.toLowerCase(), candidate.toLowerCase()),
});

export function closestMatch(
  name: string,
  candidates: readonly string[],
): string | null {
  const closest = candidates
    .map((candidate) => rank(name, candidate))
    .filter((ranked) => ranked.distance <= allowedDistance(name))
    .toSorted((left, right) => left.distance - right.distance)
    .at(0);
  return closest?.candidate ?? null;
}

export function didYouMean(
  name: string,
  candidates: readonly string[],
): string | null {
  const match = closestMatch(name, candidates);
  if (match === null) return null;
  return `did you mean "${match}"?`;
}

export const problemsOf = (outcome: Outcome<unknown>): readonly Problem[] =>
  outcome.ok ? [] : outcome.problems;

const valuesOf = <TValue>(outcome: Outcome<TValue>): TValue[] =>
  outcome.ok ? [outcome.value] : [];

export function allSucceeded<TValue>(
  outcomes: readonly Outcome<TValue>[],
): Outcome<TValue[]> {
  const problems = outcomes.flatMap(problemsOf);
  if (problems.length > 0) return failed(problems);
  return succeeded(outcomes.flatMap(valuesOf));
}

export interface NameCatalogue {
  readonly kind: string;
  names(): readonly string[];
}

export const unknownName = (
  catalogue: NameCatalogue,
  name: string,
): ProblemDetails => ({
  message: `unknown ${catalogue.kind} "${name}"`,
  suggestion: didYouMean(name, catalogue.names()),
});
