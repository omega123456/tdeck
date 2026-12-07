export const PROGRESS_MARKER = '@@tdeck-progress ';
const countPayload = (reading) => reading.total === null
    ? { done: reading.done }
    : { done: reading.done, total: reading.total };
const payloadOf = (reading) => 'phase' in reading ? { phase: reading.phase } : countPayload(reading);
export const markerLine = (reading) => `${PROGRESS_MARKER}${JSON.stringify(payloadOf(reading))}\n`;
