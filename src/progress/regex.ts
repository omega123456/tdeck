import {
  countReading,
  percentReading,
  plainLine,
  type ProgressReader,
  type ProgressReading,
  type ReadLine,
} from '../model/progress.ts';

export type MatchGroups = Readonly<Record<string, string | undefined>>;

export const NEXTEST_COUNTER = '\\(\\s*(?<done>\\d+)/\\s*(?<total>\\d+)\\)';

export const COUNT_GROUP = 'done';
export const TOTAL_GROUP = 'total';
export const PERCENT_GROUP = 'percent';
export const FILE_GROUP = 'file';

const optionalNumber = (text: string | undefined): number | null =>
  text === undefined ? null : Number(text);

const fileOf = (groups: MatchGroups): string | null =>
  groups[FILE_GROUP] ?? null;

abstract class RegexProgressReader implements ProgressReader {
  readonly #pattern: RegExp;

  constructor(pattern: RegExp) {
    this.#pattern = pattern;
  }

  read(line: string): ReadLine {
    const groups = this.#pattern.exec(line)?.groups;
    if (groups === undefined) return plainLine(line);
    const reading = this.readingFrom(groups);
    if (reading === null) return plainLine(line);
    return { text: line, reading: reading };
  }

  protected abstract readingFrom(groups: MatchGroups): ProgressReading | null;
}

export class CountRegexReader extends RegexProgressReader {
  protected readingFrom(groups: MatchGroups): ProgressReading | null {
    const done = groups[COUNT_GROUP];
    if (done === undefined) return null;
    return countReading({
      done: Number(done),
      total: optionalNumber(groups[TOTAL_GROUP]),
      file: fileOf(groups),
    });
  }
}

export class PercentRegexReader extends RegexProgressReader {
  protected readingFrom(groups: MatchGroups): ProgressReading | null {
    const percent = groups[PERCENT_GROUP];
    if (percent === undefined) return null;
    return percentReading({
      percent: Number(percent),
      file: fileOf(groups),
    });
  }
}

const EMPTY_ALTERNATIVE = '|';

export const namedGroupsOf = (pattern: RegExp): string[] => {
  const matchesEverything = new RegExp(
    `${pattern.source}${EMPTY_ALTERNATIVE}`,
    pattern.flags,
  );
  return Object.keys(matchesEverything.exec('')?.groups ?? {});
};
