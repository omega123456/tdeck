import { type CountReading, type PhaseReading, type ProgressReader, type ReadLine } from '../model/progress.ts';
export declare const PROGRESS_MARKER = "@@tdeck-progress ";
export type MarkerReading = CountReading | PhaseReading;
export declare const markerLine: (reading: MarkerReading) => string;
export declare class MarkerProgressReader implements ProgressReader {
    read(line: string): ReadLine;
}
