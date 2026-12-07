import type { CountReading, PhaseReading } from '../model/progress.ts';

export const PROGRESS_MARKER = '@@tdeck-progress ';

export type MarkerReading = CountReading | PhaseReading;

const countPayload = (reading: CountReading) =>
  reading.total === null
    ? { done: reading.done }
    : { done: reading.done, total: reading.total };

const payloadOf = (reading: MarkerReading) =>
  'phase' in reading ? { phase: reading.phase } : countPayload(reading);

export const markerLine = (reading: MarkerReading): string =>
  `${PROGRESS_MARKER}${JSON.stringify(payloadOf(reading))}\n`;
