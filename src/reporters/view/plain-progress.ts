import {
  ProgressKind,
  type CountReading,
  type PercentReading,
  type PhaseReading,
  type ProgressReading,
} from '../../model/progress.ts';
import type { SuiteIdentity } from '../../model/run.ts';

export const PLAIN_PART_SEPARATOR = ', ';

export const plainSuiteLine = (suite: SuiteIdentity, text: string): string =>
  `${suite.name} (${suite.runner}): ${text}`;

const fileParts = (file: string | null): string[] =>
  file === null ? [] : [file];

function countParts(reading: CountReading): string[] {
  const total = reading.total ?? 0;
  if (total <= 0) return [`${reading.done} done`];
  const left = Math.max(total - reading.done, 0);
  return [`${reading.done}/${total}`, `${left} left`];
}

const countReadingParts = (reading: CountReading): string[] => [
  ...countParts(reading),
  ...fileParts(reading.file),
];

const percentReadingParts = (reading: PercentReading): string[] => [
  `${reading.percent}%`,
  ...fileParts(reading.file),
];

const phaseReadingParts = (reading: PhaseReading): string[] => [reading.phase];

type ReadingOfKind<Kind extends ProgressKind> = Extract<
  ProgressReading,
  { kind: Kind }
>;

type PartsByKind = {
  readonly [Kind in ProgressKind]: (reading: ReadingOfKind<Kind>) => string[];
};

const PARTS_BY_KIND: PartsByKind = {
  count: countReadingParts,
  percent: percentReadingParts,
  phase: phaseReadingParts,
};

const partsOf = <Kind extends ProgressKind>(
  reading: ReadingOfKind<Kind>,
): string[] => PARTS_BY_KIND[reading.kind](reading);

export const plainProgressLine = (
  suite: SuiteIdentity,
  reading: ProgressReading,
): string => plainSuiteLine(suite, partsOf(reading).join(PLAIN_PART_SEPARATOR));

export class ProgressLineDeduper {
  readonly #lastLineBySuite = new Map<string, string>();

  shouldWrite(suiteKey: string, line: string): boolean {
    const isRepeat = this.#lastLineBySuite.get(suiteKey) === line;
    this.#lastLineBySuite.set(suiteKey, line);
    return !isRepeat;
  }
}
