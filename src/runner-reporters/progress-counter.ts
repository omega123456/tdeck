import path from 'node:path';
import process from 'node:process';
import { markerLine } from './marker-line.ts';

const COUNT_KIND = 'count';

const relativeToWorkingDirectory = (absoluteFile: string): string =>
  path.relative(process.cwd(), absoluteFile);

export class ProgressCounter {
  #done = 0;
  #total = 0;

  begin(total: number): void {
    this.#done = 0;
    this.#total = total;
    this.#print(null);
  }

  advance(absoluteFile: string): void {
    this.#done += 1;
    this.#print(relativeToWorkingDirectory(absoluteFile));
  }

  #print(file: string | null): void {
    process.stdout.write(
      markerLine({
        kind: COUNT_KIND,
        done: this.#done,
        total: this.#total,
        file: file,
      }),
    );
  }
}
