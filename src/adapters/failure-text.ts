import { stripVTControlCharacters } from 'node:util';
import type { FailureLocation } from '../model/failure.ts';
import { projectPath, type PathBase } from './report-paths.ts';

const NEWLINE = /\r?\n/;

export const SOURCE_LOCATION =
  /(?<file>[\w./\\@-]*[\w@-]\.[A-Za-z]\w*):(?<line>\d+)(?::\d+)?/;

const NOISE_LINES = [
  /^❯ /,
  /^at /,
  /^thread '.*panicked at /,
  /^note: run with `RUST_BACKTRACE/,
];

export interface LocationContext extends PathBase {
  readonly failureLocation: RegExp | null;
}

export function findLocation(
  text: string,
  context: LocationContext,
): FailureLocation | null {
  const pattern = context.failureLocation ?? SOURCE_LOCATION;
  const groups = pattern.exec(stripVTControlCharacters(text))?.groups;
  const file = groups?.file;
  const line = groups?.line;
  if (file === undefined) return null;
  if (line === undefined) return null;
  return { file: projectPath(context, file), line: Number(line) };
}

const isNoise = (line: string): boolean =>
  NOISE_LINES.some((pattern) => pattern.test(line));

const isMeaningful = (line: string): boolean =>
  line.length > 0 && !isNoise(line);

export const textLines = (text: string): string[] =>
  stripVTControlCharacters(text)
    .split(NEWLINE)
    .map((line) => line.trim());

export const messageLines = (text: string): string[] =>
  textLines(text).filter(isMeaningful);
