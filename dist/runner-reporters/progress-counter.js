import path from 'node:path';
import process from 'node:process';
import { markerLine } from "./marker-line.js";
const COUNT_KIND = 'count';
const relativeToWorkingDirectory = (absoluteFile) => path.relative(process.cwd(), absoluteFile);
export class ProgressCounter {
    #done = 0;
    #total = 0;
    begin(total) {
        this.#done = 0;
        this.#total = total;
        this.#print(null);
    }
    advance(absoluteFile) {
        this.#done += 1;
        this.#print(relativeToWorkingDirectory(absoluteFile));
    }
    #print(file) {
        process.stdout.write(markerLine({
            kind: COUNT_KIND,
            done: this.#done,
            total: this.#total,
            file: file,
        }));
    }
}
