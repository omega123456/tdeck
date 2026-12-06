import { createWriteStream, mkdirSync, type WriteStream } from 'node:fs';
import { finished } from 'node:stream/promises';
import path from 'node:path';

export interface LogSink {
  write(text: string): void;
}

export class SuiteLog implements LogSink {
  readonly path: string;
  readonly #stream: WriteStream;

  private constructor(file: string, stream: WriteStream) {
    this.path = file;
    this.#stream = stream;
  }

  static open(file: string): SuiteLog {
    mkdirSync(path.dirname(file), { recursive: true });
    return new SuiteLog(file, createWriteStream(file));
  }

  write(text: string): void {
    this.#stream.write(text);
  }

  writeLine(line: string): void {
    this.write(`${line}\n`);
  }

  async close(): Promise<void> {
    this.#stream.end();
    await finished(this.#stream);
  }
}
