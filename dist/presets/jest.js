import { JEST_JSON_FORMAT } from "../adapters/results/jest-json.js";
import { definePreset, NO_OPTIONS, packageBinaryCommand, } from "../plugins/contracts.js";
import { coverageDir, istanbulReport, outputFile, RUNNING_PHASE, runnerReporter, whenCoverage, } from "./shared.js";
const RESULTS_SUFFIX = '-jest.json';
const coverageOptions = (context) => [
    '--coverage',
    '--coverageReporters=json-summary',
    `--coverageDirectory=${coverageDir(context)}`,
];
const resolveJest = (context) => ({
    command: packageBinaryCommand({
        packageName: 'jest',
        binary: 'jest',
        args: [],
    }),
    phase: RUNNING_PHASE,
    reportOptions: [
        '--json',
        `--outputFile=${outputFile(context, RESULTS_SUFFIX)}`,
        '--reporters=default',
        `--reporters=${runnerReporter('jest')}`,
        ...whenCoverage(context, coverageOptions(context)),
    ],
    passthroughArgs: [],
    env: {},
    preSteps: [],
    postSteps: [],
    defaults: {
        runner: 'Jest',
        results: {
            format: JEST_JSON_FORMAT,
            path: outputFile(context, RESULTS_SUFFIX),
        },
        coverage: istanbulReport(context),
        progress: 'marker',
        failureLocation: null,
    },
});
export const jestPreset = definePreset({
    name: 'jest',
    optionsSchema: NO_OPTIONS,
    commandOverridable: true,
    injectsReportArguments: true,
    resolve: resolveJest,
});
