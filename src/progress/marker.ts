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
  type ProgressReader,
  type ReadLine,
} from '../model/progress.ts';
import {
  PROGRESS_MARKER,
  type MarkerReading,
} from '../runner-reporters/marker-line.ts';

export {
  markerLine,
  PROGRESS_MARKER,
  type MarkerReading,
} from '../runner-reporters/marker-line.ts';

const NOT_FOUND = -1;

const CountPayload = object({
  done: number(),
  total: optional(number()),
  file: optional(string()),
});

const PhasePayload = object({ phase: string() });

const MarkerPayload = pipe(
  string(),
  parseJson(),
  union([PhasePayload, CountPayload]),
);

type MarkerPayload = InferOutput<typeof MarkerPayload>;

const readingOf = (payload: MarkerPayload): MarkerReading =>
  'phase' in payload
    ? phaseReading(payload.phase)
    : countReading({
        done: payload.done,
        total: payload.total ?? null,
        file: payload.file ?? null,
      });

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
