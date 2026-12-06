import { addCounts, emptyCounts } from '../../model/counts.ts';
import type { ResultReport } from '../../plugins/contracts.ts';

export const mergeReports = (
  reports: readonly ResultReport[],
): ResultReport => ({
  counts: reports.reduce(
    (total, report) => addCounts(total, report.counts),
    emptyCounts(),
  ),
  failures: reports.flatMap((report) => report.failures),
  outputs: reports.flatMap((report) => report.outputs),
});
