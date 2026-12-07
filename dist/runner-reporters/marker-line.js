export const PROGRESS_MARKER = '@@tdeck-progress ';
const totalField = (total) => total === null ? {} : { total: total };
const fileField = (file) => file === null ? {} : { file: file };
const countPayload = (reading) => ({
    done: reading.done,
    ...totalField(reading.total),
    ...fileField(reading.file),
});
const payloadOf = (reading) => 'phase' in reading ? { phase: reading.phase } : countPayload(reading);
export const markerLine = (reading) => `${PROGRESS_MARKER}${JSON.stringify(payloadOf(reading))}\n`;
