import { addCounts, emptyCounts } from "../../model/counts.js";
export const mergeReports = (reports) => ({
    counts: reports.reduce((total, report) => addCounts(total, report.counts), emptyCounts()),
    failures: reports.flatMap((report) => report.failures),
    outputs: reports.flatMap((report) => report.outputs),
});
