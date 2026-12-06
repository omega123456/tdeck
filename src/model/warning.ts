export interface FileWarning {
  readonly file: string;
  readonly count: number;
  readonly firstMessage: string;
}

export interface WarningIdentity {
  readonly label: string;
  readonly suite: string;
}

export interface WarningInFile extends WarningIdentity, FileWarning {}

export interface WarningWithDetail extends WarningIdentity {
  readonly file: null;
  readonly count: number;
  readonly detail: string;
}

export type Warning = WarningInFile | WarningWithDetail;

export const COVERAGE_REPORT_MISSING = 'coverage report missing';

export const warningInFile = (
  identity: WarningIdentity,
  fileWarning: FileWarning,
): WarningInFile => ({
  label: identity.label,
  suite: identity.suite,
  file: fileWarning.file,
  count: fileWarning.count,
  firstMessage: fileWarning.firstMessage,
});

export interface MissingCoverageReport {
  readonly suite: string;
  readonly expectedPath: string;
}

export const coverageReportMissing = (
  missing: MissingCoverageReport,
): WarningWithDetail => ({
  label: COVERAGE_REPORT_MISSING,
  suite: missing.suite,
  file: null,
  count: 1,
  detail: `expected ${missing.expectedPath}`,
});

export const totalWarnings = (warnings: readonly Warning[]): number =>
  warnings.reduce((sum, warning) => sum + warning.count, 0);

export const warningsByLabel = (
  warnings: readonly Warning[],
): Map<string, Warning[]> => Map.groupBy(warnings, (warning) => warning.label);
