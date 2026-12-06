import {
  number,
  object,
  optional,
  parseJson,
  pipe,
  safeParse,
  string,
  union,
  type InferOutput,
} from 'valibot';
import {
  countReading,
  phaseReading,
  plainLine,
  ProgressKind,
  type CountReading,
  type PhaseReading,
  type ProgressReader,
  type ReadLine,
} from '../model/progress.ts';

export const PROGRESS_MARKER = '@@tdeck-progress ';

const NOT_FOUND = -1;

const CountPayload = object({
  done: number(),
  total: optional(number()),
});

const PhasePayload = object({ phase: string() });

const MarkerPayload = pipe(
  string(),
  parseJson(),
  union([PhasePayload, CountPayload]),
);

type MarkerPayload = InferOutput<typeof MarkerPayload>;

export type MarkerReading = CountReading | PhaseReading;

const countPayload = (reading: CountReading) =>
  reading.total === null
    ? { done: reading.done }
    : { done: reading.done, total: reading.total };

const payloadOf = (reading: MarkerReading) =>
  reading.kind === ProgressKind.count
    ? countPayload(reading)
    : { phase: reading.phase };

export const markerLine = (reading: MarkerReading): string =>
  `${PROGRESS_MARKER}${JSON.stringify(payloadOf(reading))}\n`;

const readingOf = (payload: MarkerPayload): MarkerReading =>
  'phase' in payload
    ? phaseReading(payload.phase)
    : countReading({ done: payload.done, total: payload.total ?? null });

export class MarkerProgressReader implements ProgressReader {
  read(line: string): ReadLine {
    const markerAt = line.indexOf(PROGRESS_MARKER);
    if (markerAt === NOT_FOUND) return plainLine(line);
    const payloadText = line.slice(markerAt + PROGRESS_MARKER.length);
    const payload = safeParse(MarkerPayload, payloadText);
    if (!payload.success) return plainLine(line);
    return {
      text: line.slice(0, markerAt),
      reading: readingOf(payload.output),
    };
  }
}
