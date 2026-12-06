import { stripVTControlCharacters } from 'node:util';
import { projectPath } from "./report-paths.js";
const NEWLINE = /\r?\n/;
export const SOURCE_LOCATION = /(?<file>[\w./\\@-]*[\w@-]\.[A-Za-z]\w*):(?<line>\d+)(?::\d+)?/;
const NOISE_LINES = [
    /^❯ /,
    /^at /,
    /^thread '.*panicked at /,
    /^note: run with `RUST_BACKTRACE/,
];
export function findLocation(text, context) {
    const pattern = context.failureLocation ?? SOURCE_LOCATION;
    const groups = pattern.exec(stripVTControlCharacters(text))?.groups;
    const file = groups?.file;
    const line = groups?.line;
    if (file === undefined)
        return null;
    if (line === undefined)
        return null;
    return { file: projectPath(context, file), line: Number(line) };
}
const isNoise = (line) => NOISE_LINES.some((pattern) => pattern.test(line));
const isMeaningful = (line) => line.length > 0 && !isNoise(line);
export const textLines = (text) => stripVTControlCharacters(text)
    .split(NEWLINE)
    .map((line) => line.trim());
export const messageLines = (text) => textLines(text).filter(isMeaningful);
