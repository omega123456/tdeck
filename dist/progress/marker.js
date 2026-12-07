import { number, object, optional, parseJson, pipe, safeParse, string, union, } from 'valibot';
import { countReading, phaseReading, plainLine, } from "../model/progress.js";
import { PROGRESS_MARKER, } from "../runner-reporters/marker-line.js";
export { markerLine, PROGRESS_MARKER, } from "../runner-reporters/marker-line.js";
const NOT_FOUND = -1;
const CountPayload = object({
    done: number(),
    total: optional(number()),
    file: optional(string()),
});
const PhasePayload = object({ phase: string() });
const MarkerPayload = pipe(string(), parseJson(), union([PhasePayload, CountPayload]));
const readingOf = (payload) => 'phase' in payload
    ? phaseReading(payload.phase)
    : countReading({
        done: payload.done,
        total: payload.total ?? null,
        file: payload.file ?? null,
    });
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
