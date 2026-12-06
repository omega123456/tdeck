import process from 'node:process';
import { countReading } from "../model/progress.js";
import { markerLine } from "../progress/marker.js";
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
        process.stdout.write(markerLine(countReading({ done: this.#done, total: this.#total })));
    }
}
