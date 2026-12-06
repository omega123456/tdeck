import type { ProgressConfig, RegexProgressConfig } from '../config/schema.ts';
import {
  plainLine,
  type ProgressReader,
  type ReadLine,
} from '../model/progress.ts';
import { MarkerProgressReader } from './marker.ts';
import { CountRegexReader, PercentRegexReader } from './regex.ts';

export class NoProgressReader implements ProgressReader {
  read(line: string): ReadLine {
    return plainLine(line);
  }
}

const READER_BY_SOURCE = {
  marker: () => new MarkerProgressReader(),
  none: () => new NoProgressReader(),
};

const REGEX_READER_BY_KIND = {
  count: (pattern: RegExp) => new CountRegexReader(pattern),
  percent: (pattern: RegExp) => new PercentRegexReader(pattern),
};

const regexReaderFor = (progress: RegexProgressConfig): ProgressReader =>
  REGEX_READER_BY_KIND[progress.kind](new RegExp(progress.regex));

export const progressReaderFor = (progress: ProgressConfig): ProgressReader =>
  typeof progress === 'string'
    ? READER_BY_SOURCE[progress]()
    : regexReaderFor(progress);
