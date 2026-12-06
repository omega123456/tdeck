import path from 'node:path';
import { CoverageStatus, isMeasured, } from "../../model/coverage.js";
import { suiteState, } from "../../model/suite-state.js";
import { verdictOf } from "../../model/verdict.js";
import { columnWidthsFor, finishedSuiteDetail, finishedSuiteTime, formatTableRow, headerLine, panelWidthFor, } from "./columns.js";
import { formatDuration, ruleLine, segment, } from "./format.js";
import { metricText, NO_COVERAGE_STATES, renderDetailBlocks, } from "./summary-details.js";
export { metricText, renderDetailBlocks, } from "./summary-details.js";
const INDENT = '  ';
const SUB_INDENT = '      ';
const DOUBLE_SPACE = '  ';
const TRIPLE_SPACE = '   ';
export const relativeLogsDir = ({ projectRoot, outputDir, }) => {
    const relative = path.relative(projectRoot, path.join(outputDir, 'logs'));
    return `${relative}/`;
};
export const relativeReportPath = ({ projectRoot, outputDir, }) => path.relative(projectRoot, path.join(outputDir, 'tdeck-report.json'));
function coverageLine(coverage, state) {
    if (NO_COVERAGE_STATES.has(state))
        return null;
    if (coverage.status === CoverageStatus.notConfigured)
        return null;
    const prefix = segment(`${SUB_INDENT}coverage`, 'dim');
    if (coverage.status === CoverageStatus.skipped) {
        return [prefix, segment(`${DOUBLE_SPACE}skipped (--no-coverage)`)];
    }
    if (coverage.status === CoverageStatus.noReport) {
        return [prefix, segment(`${DOUBLE_SPACE}no report`, 'yellow')];
    }
    if (!isMeasured(coverage))
        return null;
    const metrics = coverage.metrics.flatMap((metric) => [
        segment(DOUBLE_SPACE),
        metric.met
            ? segment(metricText(metric))
            : segment(metricText(metric), 'red'),
    ]);
    return [prefix, ...metrics];
}
function summaryTableLines(entries, layout) {
    return entries.flatMap((entry) => {
        const state = suiteState(entry.result);
        const row = formatTableRow({
            state: state,
            name: entry.suite.name,
            runner: entry.suite.runner,
            detail: finishedSuiteDetail(entry.result, state),
            time: finishedSuiteTime(entry.result),
        }, layout);
        const coverage = coverageLine(entry.result.coverage, state);
        return coverage === null ? [row] : [row, coverage];
    });
}
export function renderSummary(run, options) {
    const width = panelWidthFor(options.columns);
    const verdict = verdictOf(run, options.failOnWarnings);
    const logsDir = relativeLogsDir(options);
    const reportPath = relativeReportPath(options);
    const header = headerLine(options.title, [
        segment(verdict.label, 'bold', verdict.style),
        segment(`${DOUBLE_SPACE}${formatDuration(run.interval)}`, 'dim'),
    ], { panelWidth: width, ellipsis: options.glyphs.ellipsis });
    const rule = ruleLine(options.glyphs, width);
    const layout = {
        widths: columnWidthsFor(run.entries.map((entry) => entry.suite), width),
        panelWidth: width,
        glyphs: options.glyphs,
        frame: 0,
    };
    const table = summaryTableLines(run.entries, layout);
    const blocks = renderDetailBlocks(run, {
        glyphs: options.glyphs,
        projectRoot: options.projectRoot,
        logsDir: logsDir,
        truncate: true,
        panelWidth: width,
    });
    const detailLines = blocks.flatMap((block) => [[], ...block]);
    const footer = [
        [
            segment(INDENT),
            segment(verdict.label, 'bold', verdict.style),
            segment(`${TRIPLE_SPACE}exit ${verdict.exitCode}`),
        ],
        [segment(`${INDENT}logs     ${logsDir}`)],
        [segment(`${INDENT}report   ${reportPath}`)],
    ];
    return [header, rule, ...table, ...detailLines, rule, ...footer];
}
