import { ProgressKind, } from "../../model/progress.js";
export const PLAIN_PART_SEPARATOR = ', ';
export const plainSuiteLine = (suite, text) => `${suite.name} (${suite.runner}): ${text}`;
const fileParts = (file) => file === null ? [] : [file];
function countParts(reading) {
    const total = reading.total ?? 0;
    if (total <= 0)
        return [`${reading.done} done`];
    const left = Math.max(total - reading.done, 0);
    return [`${reading.done}/${total}`, `${left} left`];
}
const countReadingParts = (reading) => [
    ...countParts(reading),
    ...fileParts(reading.file),
];
const percentReadingParts = (reading) => [
    `${reading.percent}%`,
    ...fileParts(reading.file),
];
const phaseReadingParts = (reading) => [reading.phase];
const PARTS_BY_KIND = {
    count: countReadingParts,
    percent: percentReadingParts,
    phase: phaseReadingParts,
};
const partsOf = (reading) => PARTS_BY_KIND[reading.kind](reading);
export const plainProgressLine = (suite, reading) => plainSuiteLine(suite, partsOf(reading).join(PLAIN_PART_SEPARATOR));
export class ProgressLineDeduper {
    #lastLineBySuite = new Map();
    shouldWrite(suiteKey, line) {
        const isRepeat = this.#lastLineBySuite.get(suiteKey) === line;
        this.#lastLineBySuite.set(suiteKey, line);
        return !isRepeat;
    }
}
