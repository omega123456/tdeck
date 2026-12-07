import { GO_COVERPROFILE_FORMAT } from "../adapters/coverage/go-coverprofile.js";
import { argvCommand, definePreset, NO_OPTIONS, } from "../plugins/contracts.js";
import { junitReport, outputFile, RUNNING_PHASE, whenCoverage, } from "./shared.js";
const COVERAGE_SUFFIX = '-coverage.out';
const resolveGo = (context) => ({
    command: argvCommand(['gotestsum', '--', './...']),
    phase: RUNNING_PHASE,
    reportOptions: [`--junitfile=${junitReport(context).path}`],
    passthroughArgs: whenCoverage(context, [
        `-coverprofile=${outputFile(context, COVERAGE_SUFFIX)}`,
    ]),
    env: {},
    preSteps: [],
    postSteps: [],
    defaults: {
        runner: 'gotestsum',
        results: junitReport(context),
        coverage: {
            format: GO_COVERPROFILE_FORMAT,
            path: outputFile(context, COVERAGE_SUFFIX),
        },
        progress: 'none',
        failureLocation: null,
    },
});
export const goPreset = definePreset({
    name: 'go',
    optionsSchema: NO_OPTIONS,
    commandOverridable: true,
    injectsReportArguments: true,
    resolve: resolveGo,
});
