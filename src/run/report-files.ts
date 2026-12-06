import { mkdir, rm, glob } from 'node:fs/promises';
import path from 'node:path';

const GLOB_CHARACTERS = /[*?[\]{}]/;
const POSIX_SEPARATOR = '/';

export const isGlob = (pattern: string): boolean =>
  GLOB_CHARACTERS.test(pattern);

const portablePattern = (pattern: string): string =>
  pattern.split(path.sep).join(POSIX_SEPARATOR);

export async function expandReportPath(pattern: string): Promise<string[]> {
  const matches: string[] = [];
  for await (const match of glob(portablePattern(pattern))) {
    matches.push(path.resolve(match));
  }
  return matches.toSorted();
}

async function prepareReportPath(pattern: string): Promise<void> {
  const matches = await expandReportPath(pattern);
  await Promise.all(matches.map((file) => rm(file, { force: true })));
  if (isGlob(pattern)) return;
  await mkdir(path.dirname(pattern), { recursive: true });
}

export async function prepareReportFiles(
  patterns: readonly string[],
): Promise<void> {
  await Promise.all(patterns.map(prepareReportPath));
}
