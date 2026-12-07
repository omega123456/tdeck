import type { CountReading, PhaseReading } from '../model/progress.ts';

export const PROGRESS_MARKER = '@@tdeck-progress ';

export type MarkerReading = CountReading | PhaseReading;

const totalField = (total: number | null) =>
  total === null ? {} : { total: total };

const fileField = (file: string | null) =>
  file === null ? {} : { file: file };

const countPayload = (reading: CountReading) => ({
  done: reading.done,
  ...totalField(reading.total),
  ...fileField(reading.file),
});

const payloadOf = (reading: MarkerReading) =>
  'phase' in reading ? { phase: reading.phase } : countPayload(reading);

export const markerLine = (reading: MarkerReading): string =>
  `${PROGRESS_MARKER}${JSON.stringify(payloadOf(reading))}\n`;
