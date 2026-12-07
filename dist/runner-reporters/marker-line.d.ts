import type { CountReading, PhaseReading } from '../model/progress.ts';
export declare const PROGRESS_MARKER = "@@tdeck-progress ";
export type MarkerReading = CountReading | PhaseReading;
export declare const markerLine: (reading: MarkerReading) => string;
