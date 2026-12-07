import { countReading, percentReading, plainLine, } from "../model/progress.js";
export const NEXTEST_COUNTER = '\\(\\s*(?<done>\\d+)/\\s*(?<total>\\d+)\\)';
export const COUNT_GROUP = 'done';
export const TOTAL_GROUP = 'total';
export const PERCENT_GROUP = 'percent';
export const FILE_GROUP = 'file';
const optionalNumber = (text) => text === undefined ? null : Number(text);
const fileOf = (groups) => groups[FILE_GROUP] ?? null;
class RegexProgressReader {
    #pattern;
    constructor(pattern) {
        this.#pattern = pattern;
    }
    read(line) {
        const groups = this.#pattern.exec(line)?.groups;
        if (groups === undefined)
            return plainLine(line);
        const reading = this.readingFrom(groups);
        if (reading === null)
            return plainLine(line);
        return { text: line, reading: reading };
    }
}
export class CountRegexReader extends RegexProgressReader {
    readingFrom(groups) {
        const done = groups[COUNT_GROUP];
        if (done === undefined)
            return null;
        return countReading({
            done: Number(done),
            total: optionalNumber(groups[TOTAL_GROUP]),
            file: fileOf(groups),
        });
    }
}
export class PercentRegexReader extends RegexProgressReader {
    readingFrom(groups) {
        const percent = groups[PERCENT_GROUP];
        if (percent === undefined)
            return null;
        return percentReading({
            percent: Number(percent),
            file: fileOf(groups),
        });
    }
}
const EMPTY_ALTERNATIVE = '|';
export const namedGroupsOf = (pattern) => {
    const matchesEverything = new RegExp(`${pattern.source}${EMPTY_ALTERNATIVE}`, pattern.flags);
    return Object.keys(matchesEverything.exec('')?.groups ?? {});
};
