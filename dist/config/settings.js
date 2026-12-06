import path from 'node:path';
import { allSucceeded, failed, problemsOf, succeeded, unknownName, usageProblem, } from "./problems.js";
import { AUTO_REPORTER } from "./schema.js";
export const REPORTER_VARIABLE = 'TDECK_REPORTER';
export const Flag = {
    concurrency: '--concurrency',
    bail: '--bail',
    noBail: '--no-bail',
    bailAfter: '--bail-after',
    reporter: '--reporter',
    suite: '--suite',
    tag: '--tag',
    excludeTag: '--exclude-tag',
};
const isPositiveWholeNumber = (value) => Number.isInteger(value) && value >= 1;
function countFlagProblems(flag, value) {
    if (value === null)
        return [];
    if (isPositiveWholeNumber(value))
        return [];
    return [
        usageProblem({
            flag: flag,
            message: `expected a whole number of at least 1, got ${value}`,
        }),
    ];
}
function bailConflictProblems(overrides) {
    if (overrides.bail === null)
        return [];
    if (overrides.bailAfter === null)
        return [];
    const bailFlag = overrides.bail ? Flag.bail : Flag.noBail;
    return [
        usageProblem({
            flag: Flag.bailAfter,
            message: `${bailFlag} and ${Flag.bailAfter} cannot be used together`,
        }),
    ];
}
export const overrideProblems = (overrides) => [
    ...countFlagProblems(Flag.concurrency, overrides.concurrency),
    ...countFlagProblems(Flag.bailAfter, overrides.bailAfter),
    ...bailConflictProblems(overrides),
];
function bailSetting(configured, overrides) {
    if (overrides.bailAfter !== null)
        return overrides.bailAfter;
    if (overrides.bail !== null)
        return overrides.bail;
    return configured;
}
function bailThreshold(bail) {
    if (bail === false)
        return null;
    if (bail === true)
        return 1;
    return bail;
}
export const runSettingsFor = ({ config, loaded, overrides, }) => ({
    title: config.title ?? path.basename(loaded.dir),
    configFile: loaded.file,
    projectRoot: loaded.dir,
    outputDir: path.resolve(loaded.dir, config.outputDir),
    concurrency: overrides.concurrency ?? config.concurrency,
    bail: bailThreshold(bailSetting(config.bail, overrides)),
    bailMode: config.bailMode,
    failOnWarnings: config.failOnWarnings,
    coverage: overrides.coverage,
});
function terminalChoice(request) {
    const flagValue = request.overrides.reporter;
    if (flagValue !== null) {
        return {
            name: flagValue,
            problemAt: (details) => usageProblem({ ...details, flag: Flag.reporter }),
        };
    }
    const variableValue = request.reporterVariable;
    if (variableValue !== null) {
        return {
            name: variableValue,
            problemAt: (details) => usageProblem({ ...details, flag: REPORTER_VARIABLE }),
        };
    }
    return {
        name: request.config.reporter,
        problemAt: (details) => request.loaded.source.problemAt({ ...details, path: ['reporter'] }),
    };
}
const terminalReporterCatalogue = (reporters) => ({
    kind: reporters.kind,
    names: () => [
        AUTO_REPORTER,
        ...reporters
            .values()
            .filter((definition) => definition.terminal !== false)
            .map((definition) => definition.name),
    ],
});
function terminalReporterFor(request) {
    const choice = terminalChoice(request);
    const reporters = request.registries.reporters;
    if (choice.name === AUTO_REPORTER)
        return succeeded(choice.name);
    const definition = reporters.get(choice.name);
    if (definition === undefined) {
        const candidates = terminalReporterCatalogue(reporters);
        return failed([choice.problemAt(unknownName(candidates, choice.name))]);
    }
    if (definition.terminal === false) {
        return failed([
            choice.problemAt({
                message: `reporter "${choice.name}" cannot be used as a terminal reporter`,
            }),
        ]);
    }
    return succeeded(choice.name);
}
function extraReporterFor(request, index) {
    const name = request.config.reporters[index];
    const reporters = request.registries.reporters;
    if (reporters.has(name))
        return succeeded(name);
    return failed([
        request.loaded.source.problemAt({
            ...unknownName(reporters, name),
            path: ['reporters', index],
        }),
    ]);
}
export function reporterSelectionFor(request) {
    const terminal = terminalReporterFor(request);
    const extras = allSucceeded([...request.config.reporters.keys()].map((index) => extraReporterFor(request, index)));
    if (!terminal.ok) {
        return failed([...terminal.problems, ...problemsOf(extras)]);
    }
    if (!extras.ok)
        return extras;
    return succeeded({ terminal: terminal.value, extras: extras.value });
}
