export declare const ProgressKind: {
    readonly count: "count";
    readonly percent: "percent";
    readonly phase: "phase";
};
export type ProgressKind = (typeof ProgressKind)[keyof typeof ProgressKind];
export interface CountReading {
    readonly kind: typeof ProgressKind.count;
    readonly done: number;
    readonly total: number | null;
}
export interface PercentReading {
    readonly kind: typeof ProgressKind.percent;
    readonly percent: number;
}
export interface PhaseReading {
    readonly kind: typeof ProgressKind.phase;
    readonly phase: string;
}
export type ProgressReading = CountReading | PercentReading | PhaseReading;
export interface CountProgress {
    readonly done: number;
    readonly total: number | null;
}
export declare const countReading: ({ done, total }: CountProgress) => CountReading;
export declare const percentReading: (percent: number) => PercentReading;
export declare const phaseReading: (phase: string) => PhaseReading;
export interface ReadLine {
    readonly text: string;
    readonly reading: ProgressReading | null;
}
export interface ProgressReader {
    read(line: string): ReadLine;
}
export declare const plainLine: (text: string) => ReadLine;
