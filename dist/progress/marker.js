import { number, object, optional, parseJson, pipe, safeParse, string, union, } from 'valibot';
import { countReading, phaseReading, plainLine, ProgressKind, } from "../model/progress.js";
export const PROGRESS_MARKER = '@@tdeck-progress ';
const NOT_FOUND = -1;
const CountPayload = object({
    done: number(),
    total: optional(number()),
});
const PhasePayload = object({ phase: string() });
const MarkerPayload = pipe(string(), parseJson(), union([PhasePayload, CountPayload]));
const countPayload = (reading) => reading.total === null
    ? { done: reading.done }
    : { done: reading.done, total: reading.total };
const payloadOf = (reading) => reading.kind === ProgressKind.count
    ? countPayload(reading)
    : { phase: reading.phase };
export const markerLine = (reading) => `${PROGRESS_MARKER}${JSON.stringify(payloadOf(reading))}\n`;
const readingOf = (payload) => 'phase' in payload
    ? phaseReading(payload.phase)
    : countReading({ done: payload.done, total: payload.total ?? null });
export class MarkerProgressReader {
    read(line) {
        const markerAt = line.indexOf(PROGRESS_MARKER);
        if (markerAt === NOT_FOUND)
            return plainLine(line);
        const payloadText = line.slice(markerAt + PROGRESS_MARKER.length);
        const payload = safeParse(MarkerPayload, payloadText);
        if (!payload.success)
            return plainLine(line);
        return {
            text: line.slice(0, markerAt),
            reading: readingOf(payload.output),
        };
    }
}
