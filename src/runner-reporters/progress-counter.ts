import process from 'node:process';
import { countReading } from '../model/progress.ts';
import { markerLine } from '../progress/marker.ts';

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
      markerLine(countReading({ done: this.#done, total: this.#total })),
    );
  }
}
