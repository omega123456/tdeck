import { type ProgressReader, type ReadLine } from '../model/progress.ts';
export { markerLine, PROGRESS_MARKER, type MarkerReading, } from '../runner-reporters/marker-line.ts';
export declare class MarkerProgressReader implements ProgressReader {
    read(line: string): ReadLine;
}
