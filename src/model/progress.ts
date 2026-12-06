export const ProgressKind = {
  count: 'count',
  percent: 'percent',
  phase: 'phase',
} as const;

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

export const countReading = ({ done, total }: CountProgress): CountReading => ({
  kind: ProgressKind.count,
  done: done,
  total: total,
});

export const percentReading = (percent: number): PercentReading => ({
  kind: ProgressKind.percent,
  percent: percent,
});

export const phaseReading = (phase: string): PhaseReading => ({
  kind: ProgressKind.phase,
  phase: phase,
});

export interface ReadLine {
  readonly text: string;
  readonly reading: ProgressReading | null;
}

export interface ProgressReader {
  read(line: string): ReadLine;
}

export const plainLine = (text: string): ReadLine => ({
  text: text,
  reading: null,
});
