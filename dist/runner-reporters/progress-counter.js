import process from 'node:process';
import { markerLine } from "./marker-line.js";
const COUNT_KIND = 'count';
export class ProgressCounter {
    #done = 0;
    #total = 0;
    begin(total) {
        this.#done = 0;
        this.#total = total;
        this.#print();
    }
    advance() {
        this.#done += 1;
        this.#print();
    }
    #print() {
        process.stdout.write(markerLine({ kind: COUNT_KIND, done: this.#done, total: this.#total }));
    }
}
