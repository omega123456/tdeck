import type { ProgressConfig } from '../config/schema.ts';
import { type ProgressReader, type ReadLine } from '../model/progress.ts';
export declare class NoProgressReader implements ProgressReader {
    read(line: string): ReadLine;
}
export declare const progressReaderFor: (progress: ProgressConfig) => ProgressReader;
