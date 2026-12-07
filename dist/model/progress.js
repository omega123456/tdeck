export const ProgressKind = {
    count: 'count',
    percent: 'percent',
    phase: 'phase',
};
export const countReading = ({ done, total, file = null, }) => ({
    kind: ProgressKind.count,
    done: done,
    total: total,
    file: file,
});
export const percentReading = ({ percent, file = null, }) => ({
    kind: ProgressKind.percent,
    percent: percent,
    file: file,
});
export const phaseReading = (phase) => ({
    kind: ProgressKind.phase,
    phase: phase,
});
export const plainLine = (text) => ({
    text: text,
    reading: null,
});
