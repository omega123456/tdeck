export const END_OF_OPTIONS = '--';

const NOT_FOUND = -1;

export interface ReportArguments {
  readonly options: readonly string[];
  readonly passthrough: readonly string[];
}

export function insertOptions(
  args: readonly string[],
  options: readonly string[],
): string[] {
  const separatorAt = args.indexOf(END_OF_OPTIONS);
  if (separatorAt === NOT_FOUND) return [...args, ...options];
  return [
    ...args.slice(0, separatorAt),
    ...options,
    ...args.slice(separatorAt),
  ];
}

export function appendPassthrough(
  args: readonly string[],
  passthrough: readonly string[],
): string[] {
  if (passthrough.length === 0) return [...args];
  if (args.includes(END_OF_OPTIONS)) return [...args, ...passthrough];
  return [...args, END_OF_OPTIONS, ...passthrough];
}

export const placeReportArguments = (
  args: readonly string[],
  report: ReportArguments,
): string[] =>
  appendPassthrough(insertOptions(args, report.options), report.passthrough);
