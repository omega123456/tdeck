import { NotRunReason } from "../../model/run.js";
import { SuiteState, suiteState } from "../../model/suite-state.js";
import { StopReason } from "../../plugins/contracts.js";
import { columnWidthsFor, finishedSuiteDetail, finishedSuiteTime, formatTableRow, headerLine, panelWidthFor, progressDetail, } from "./columns.js";
import { charLength, formatDuration, glyphSegment, lineLength, ruleLine, segment, } from "./format.js";
import { PanelState } from "./panel-state.js";
export { PanelState } from "./panel-state.js";
export const MIN_LIVE_ROWS = 8;
export const SPINNER_INTERVAL_MS = 80;
const CHROME_ROWS = 5;
const MAX_RUNNING_ROWS = 8;
const TALLY_GAP = '   ';
const INDENT = '  ';
const SINGLE_SPACE = ' ';
const PROBLEM_STATES = new Set([
    SuiteState.failed,
    SuiteState.warned,
    SuiteState.cancelled,
    SuiteState.interrupted,
]);
function forceQuitHint(reason) {
    if (reason === null)
        return null;
    const text = reason === StopReason.interrupt
        ? 'Press Ctrl-C again to force quit'
        : 'Press Ctrl-C to force quit';
    return [segment(`${INDENT}${text}`)];
}
function runningDetail(row, state, options) {
    if (state.cancelsRunning)
        return [segment('stopping', 'cyan')];
    const width = panelWidthFor(options.size.columns);
    return progressDetail(row.reading, options.glyphs, width);
}
function rowDetail(row, state, options) {
    if (row.state === SuiteState.queued)
        return [segment('queued', 'dim')];
    if (row.state === SuiteState.running) {
        return runningDetail(row, state, options);
    }
    if (row.result !== null) {
        return finishedSuiteDetail(row.result, suiteState(row.result));
    }
    const reason = row.notRunReason ?? NotRunReason.bail;
    return [segment(`not run  ${reason}`)];
}
function rowTime(row, now) {
    if (row.state === SuiteState.running && row.startedAt !== null) {
        return formatDuration({ start: row.startedAt, end: now });
    }
    if (row.result !== null)
        return finishedSuiteTime(row.result);
    return null;
}
function toTableRow(row, state, options) {
    return {
        state: row.state,
        name: row.suite.name,
        runner: row.suite.runner,
        detail: rowDetail(row, state, options),
        time: rowTime(row, options.now),
    };
}
function sliceRunning(rows, space) {
    const limit = Math.min(MAX_RUNNING_ROWS, space);
    if (rows.length <= limit)
        return { shown: rows, hidden: 0 };
    if (space <= 0)
        return { shown: [], hidden: 0 };
    const shownCount = Math.min(MAX_RUNNING_ROWS, space - 1);
    return {
        shown: rows.slice(0, shownCount),
        hidden: rows.length - shownCount,
    };
}
const byLatestFinished = (left, right) => (right.finishedOrder ?? 0) - (left.finishedOrder ?? 0);
function sliceProblems(rows, space) {
    if (rows.length <= space)
        return { shown: rows, hidden: 0 };
    if (space <= 0)
        return { shown: [], hidden: 0 };
    const shownCount = space - 1;
    const latestKeys = new Set(rows
        .toSorted(byLatestFinished)
        .slice(0, shownCount)
        .map((row) => row.suite.key));
    return {
        shown: rows.filter((row) => latestKeys.has(row.suite.key)),
        hidden: rows.length - shownCount,
    };
}
function collapseLine(glyphs, state, label) {
    return [
        segment(INDENT),
        glyphSegment(glyphs, state),
        segment(`${SINGLE_SPACE}${label}`),
    ];
}
function collapseLinesFor(rows, glyphs) {
    const passedCount = rows.filter((row) => row.state === SuiteState.passed).length;
    const queuedCount = rows.filter((row) => row.state === SuiteState.queued).length;
    const notRunCount = rows.filter((row) => row.state === SuiteState.notRun).length;
    const lines = [];
    if (passedCount > 0) {
        lines.push(collapseLine(glyphs, SuiteState.passed, `${passedCount} passed`));
    }
    if (queuedCount > 0) {
        lines.push(collapseLine(glyphs, SuiteState.queued, `${queuedCount} queued`));
    }
    if (notRunCount > 0) {
        lines.push(collapseLine(glyphs, SuiteState.notRun, `${notRunCount} not run`));
    }
    return lines;
}
function moreProblemsLine(hidden) {
    const word = hidden === 1 ? 'problem' : 'problems';
    return [segment(`${INDENT}+${hidden} more ${word}`)];
}
function collapsedBody(state, budget, options) {
    const collapsed = collapseLinesFor(state.rows, options.glyphs).slice(0, Math.max(0, budget));
    const afterCollapse = Math.max(0, budget - collapsed.length);
    const running = sliceRunning(state.rows.filter((row) => row.state === SuiteState.running), afterCollapse);
    const usedByRunning = running.shown.length + (running.hidden > 0 ? 1 : 0);
    const problems = sliceProblems(state.rows.filter((row) => PROBLEM_STATES.has(row.state)), Math.max(0, afterCollapse - usedByRunning));
    const visible = [...running.shown, ...problems.shown];
    const width = panelWidthFor(options.size.columns);
    const layout = {
        widths: columnWidthsFor(visible.map((row) => row.suite), width),
        panelWidth: width,
        glyphs: options.glyphs,
        frame: state.frame,
    };
    const lines = running.shown.map((row) => formatTableRow(toTableRow(row, state, options), layout));
    if (running.hidden > 0) {
        lines.push([
            segment(`${INDENT}${options.glyphs.ellipsis} and ${running.hidden} more running`),
        ]);
    }
    lines.push(...problems.shown.map((row) => formatTableRow(toTableRow(row, state, options), layout)));
    if (problems.hidden > 0)
        lines.push(moreProblemsLine(problems.hidden));
    return [...lines, ...collapsed];
}
function fullBody(state, options) {
    const width = panelWidthFor(options.size.columns);
    const layout = {
        widths: columnWidthsFor(state.rows.map((row) => row.suite), width),
        panelWidth: width,
        glyphs: options.glyphs,
        frame: state.frame,
    };
    return state.rows.map((row) => formatTableRow(toTableRow(row, state, options), layout));
}
function footerTallies(rows) {
    const failed = rows.filter((row) => row.state === SuiteState.failed).length;
    const warned = rows.filter((row) => row.state === SuiteState.warned).length;
    const running = rows.filter((row) => row.state === SuiteState.running).length;
    const tallies = [];
    if (failed > 0)
        tallies.push(segment(`failed ${failed}`, 'red'));
    if (warned > 0)
        tallies.push(segment(`warnings ${warned}`, 'yellow'));
    if (running > 0)
        tallies.push(segment(`running ${running}`));
    return tallies;
}
function joinWithGap(parts) {
    return parts.flatMap((part, index) => index === 0 ? [part] : [segment(TALLY_GAP), part]);
}
function footerLine(state, logsDir, panelWidth) {
    const tallies = footerTallies(state.rows);
    const base = [segment(INDENT), ...joinWithGap(tallies)];
    const logsText = `logs ${logsDir}`;
    const prefix = tallies.length > 0 ? TALLY_GAP : '';
    const fitsLogs = lineLength(base) + charLength(prefix) + charLength(logsText) <= panelWidth;
    if (!fitsLogs)
        return base;
    return [...base, segment(`${prefix}${logsText}`)];
}
export function renderPanel(state, options) {
    const width = panelWidthFor(options.size.columns);
    const hint = forceQuitHint(state.stopReason);
    const budget = Math.max(0, options.size.rows - CHROME_ROWS - (hint === null ? 0 : 1));
    const headerWord = state.stopReason === null ? 'running' : 'stopping';
    const elapsed = formatDuration({ start: state.startedAt, end: options.now });
    const header = headerLine(options.title, [segment(headerWord, 'bold', 'cyan'), segment(`  ${elapsed}`, 'dim')], { panelWidth: width, ellipsis: options.glyphs.ellipsis });
    const body = state.rows.length <= budget
        ? fullBody(state, options)
        : collapsedBody(state, budget, options);
    const rule = ruleLine(options.glyphs, width);
    const lines = [
        header,
        rule,
        ...body,
        rule,
        footerLine(state, options.logsDir, width),
    ];
    if (hint !== null)
        lines.push(hint);
    return lines;
}
