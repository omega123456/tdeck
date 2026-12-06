export const ProgressKind = {
    count: 'count',
    percent: 'percent',
    phase: 'phase',
};
export const countReading = ({ done, total }) => ({
    kind: ProgressKind.count,
    done: done,
    total: total,
});
export const percentReading = (percent) => ({
    kind: ProgressKind.percent,
    percent: percent,
});
export const phaseReading = (phase) => ({
    kind: ProgressKind.phase,
    phase: phase,
});
export const plainLine = (text) => ({
    text: text,
    reading: null,
});
