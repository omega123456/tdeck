import { plainLine, } from "../model/progress.js";
import { MarkerProgressReader } from "./marker.js";
import { CountRegexReader, PercentRegexReader } from "./regex.js";
export class NoProgressReader {
    read(line) {
        return plainLine(line);
    }
}
const READER_BY_SOURCE = {
    marker: () => new MarkerProgressReader(),
    none: () => new NoProgressReader(),
};
const REGEX_READER_BY_KIND = {
    count: (pattern) => new CountRegexReader(pattern),
    percent: (pattern) => new PercentRegexReader(pattern),
};
const regexReaderFor = (progress) => REGEX_READER_BY_KIND[progress.kind](new RegExp(progress.regex));
export const progressReaderFor = (progress) => typeof progress === 'string'
    ? READER_BY_SOURCE[progress]()
    : regexReaderFor(progress);
