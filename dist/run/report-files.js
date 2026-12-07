import { mkdir, rm, glob } from 'node:fs/promises';
import path from 'node:path';
const GLOB_CHARACTERS = /[*?[\]{}]/;
const POSIX_SEPARATOR = '/';
export const isGlob = (pattern) => GLOB_CHARACTERS.test(pattern);
const portablePattern = (pattern) => pattern.split(path.sep).join(POSIX_SEPARATOR);
export async function expandReportPath(pattern) {
    const matches = [];
    for await (const match of glob(portablePattern(pattern))) {
        matches.push(path.resolve(match));
    }
    return matches.toSorted();
}
async function prepareReportPath(pattern) {
    const matches = await expandReportPath(pattern);
    await Promise.all(matches.map((file) => rm(file, { force: true })));
    if (isGlob(pattern))
        return;
    await mkdir(path.dirname(pattern), { recursive: true });
}
export async function prepareReportFiles(patterns) {
    await Promise.all(patterns.map(prepareReportPath));
}
