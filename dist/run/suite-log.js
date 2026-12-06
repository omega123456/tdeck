import { createWriteStream, mkdirSync } from 'node:fs';
import { finished } from 'node:stream/promises';
import path from 'node:path';
export class SuiteLog {
    path;
    #stream;
    constructor(file, stream) {
        this.path = file;
        this.#stream = stream;
    }
    static open(file) {
        mkdirSync(path.dirname(file), { recursive: true });
        return new SuiteLog(file, createWriteStream(file));
    }
    write(text) {
        this.#stream.write(text);
    }
    writeLine(line) {
        this.write(`${line}\n`);
    }
    async close() {
        this.#stream.end();
        await finished(this.#stream);
    }
}
