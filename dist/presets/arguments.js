export const END_OF_OPTIONS = '--';
const NOT_FOUND = -1;
export function insertOptions(args, options) {
    const separatorAt = args.indexOf(END_OF_OPTIONS);
    if (separatorAt === NOT_FOUND)
        return [...args, ...options];
    return [
        ...args.slice(0, separatorAt),
        ...options,
        ...args.slice(separatorAt),
    ];
}
export function appendPassthrough(args, passthrough) {
    if (passthrough.length === 0)
        return [...args];
    if (args.includes(END_OF_OPTIONS))
        return [...args, ...passthrough];
    return [...args, END_OF_OPTIONS, ...passthrough];
}
export const placeReportArguments = (args, report) => appendPassthrough(insertOptions(args, report.options), report.passthrough);
