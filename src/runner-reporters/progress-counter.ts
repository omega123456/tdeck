import process from 'node:process';
import { markerLine } from './marker-line.ts';

const COUNT_KIND = 'count';

export class ProgressCounter {
  #done = 0;
  #total = 0;

  begin(total: number): void {
    this.#done = 0;
    this.#total = total;
    this.#print();
  }

  advance(): void {
    this.#done += 1;
    this.#print();
  }

  #print(): void {
    process.stdout.write(
      markerLine({ kind: COUNT_KIND, done: this.#done, total: this.#total }),
    );
  }
}
