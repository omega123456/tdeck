import { ranNoTests } from "../model/counts.js";
import { CoverageStatus, isMeasured, } from "../model/coverage.js";
import { ExecutionKind, } from "../model/run.js";
import { SuiteState, suiteState, } from "../model/suite-state.js";
import { verdictOf } from "../model/verdict.js";
import { Charset, } from "../plugins/contracts.js";
import { countsPlainText, formatDuration, plainPainter, renderStyledLine, } from "./view/format.js";
import { glyphsFor } from "./view/glyphs.js";
import { PLAIN_PART_SEPARATOR, plainProgressLine, plainSuiteLine, ProgressLineDeduper, } from "./view/plain-progress.js";
import { metricText, NO_COVERAGE_STATES, renderDetailBlocks, } from "./view/summary-details.js";
import { relativeLogsDir, relativeReportPath } from "./view/summary.js";
export const PLAIN_REPORTER = 'plain';
const METRIC_SEPARATOR = ' ';
const FOOTER_GAP = '   ';
function plainStateWord(result, state) {
    if (state === SuiteState.warned) {
        const noTestsOnly = ranNoTests(result.counts) && result.warnings.length === 0;
        return noTestsOnly ? 'no tests run' : 'warnings';
    }
    return state;
}
function plainCoverage(coverage, state) {
    if (NO_COVERAGE_STATES.has(state))
        return null;
    if (coverage.status === CoverageStatus.notConfigured)
        return null;
    if (coverage.status === CoverageStatus.skipped) {
        return 'coverage skipped (--no-coverage)';
    }
    if (coverage.status === CoverageStatus.noReport)
        return 'coverage no report';
    if (!isMeasured(coverage))
        return null;
    return coverage.metrics.map(metricText).join(METRIC_SEPARATOR);
}
export const plainSuiteStartLine = (suite) => plainSuiteLine(suite, 'start');
export function plainSuiteFinishLine(suite, result) {
    const state = suiteState(result);
    const parts = [plainStateWord(result, state)];
    if (result.execution.kind === ExecutionKind.notRun) {
        parts.push(result.execution.reason);
        return plainSuiteLine(suite, parts.join(PLAIN_PART_SEPARATOR));
    }
    if (!ranNoTests(result.counts))
        parts.push(countsPlainText(result.counts));
    parts.push(formatDuration(result.execution.interval));
    const coverage = plainCoverage(result.coverage, state);
    if (coverage !== null)
        parts.push(coverage);
    return plainSuiteLine(suite, parts.join(PLAIN_PART_SEPARATOR));
}
export function plainDetailLines(run, context) {
    const logsDir = relativeLogsDir(context);
    const blocks = renderDetailBlocks(run, {
        glyphs: glyphsFor(Charset.ascii),
        projectRoot: context.projectRoot,
        logsDir: logsDir,
        truncate: false,
        panelWidth: null,
    });
    return blocks.flat().map((line) => renderStyledLine(line, plainPainter));
}
export function plainFooterLine(run, context) {
    const verdict = verdictOf(run, context.failOnWarnings);
    const logsDir = relativeLogsDir(context);
    const reportPath = relativeReportPath(context);
    return [
        `tdeck: ${verdict.label}`,
        `exit ${verdict.exitCode}`,
        `logs ${logsDir}`,
        `report ${reportPath}`,
    ].join(FOOTER_GAP);
}
export function createPlainReporter(context) {
    const writeLine = (line) => {
        context.stdout.write(`${line}\n`);
    };
    const progressLines = new ProgressLineDeduper();
    const writeProgress = (event) => {
        const line = plainProgressLine(event.suite, event.reading);
        if (!progressLines.shouldWrite(event.suite.key, line))
            return;
        writeLine(line);
    };
    return {
        runStarted: () => writeLine('tdeck: start'),
        suiteStarted: (event) => writeLine(plainSuiteStartLine(event.suite)),
        suiteProgress: (event) => writeProgress(event),
        suiteFinished: (event) => writeLine(plainSuiteFinishLine(event.suite, event.result)),
        runStopping: () => undefined,
        runFinished: (event) => {
            plainDetailLines(event.run, context).forEach(writeLine);
            writeLine(plainFooterLine(event.run, context));
        },
        runAborted: () => undefined,
    };
}
export const plainReporter = {
    name: PLAIN_REPORTER,
    create: createPlainReporter,
};
