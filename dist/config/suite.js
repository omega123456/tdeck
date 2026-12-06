import path from 'node:path';
import { failed, problemsOf, succeeded } from "./problems.js";
import { CoverageSetupKind, } from "./resolved.js";
import { basisFor, warningRulesFor } from "./suite-basis.js";
import { failureLocationFor, progressFor } from "./suite-readers.js";
import { coverageFor, resultsFor } from "./suite-reports.js";
import { defaultsOf, planFor, runnerLabel, stepsFor, } from "./suite-steps.js";
const LOGS_DIR = 'logs';
const LOG_EXTENSION = '.log';
const reportFilesOf = (results, coverage) => coverage.kind === CoverageSetupKind.measure
    ? [results.path, coverage.path]
    : [results.path];
const assembleSuite = (subject, parts) => ({
    key: subject.key,
    name: subject.config.name ?? subject.key,
    runner: runnerLabel(subject, parts.plan),
    cwd: subject.cwd,
    tags: subject.config.tags ?? [],
    exclusive: subject.config.exclusive ?? false,
    steps: stepsFor(subject, parts.plan),
    progress: parts.progress,
    results: parts.results,
    coverage: parts.coverage,
    warnings: parts.warnings,
    failureLocation: parts.failureLocation,
    reportFiles: reportFilesOf(parts.results, parts.coverage),
    logPath: path.join(subject.shared.settings.outputDir, LOGS_DIR, `${subject.key}${LOG_EXTENSION}`),
});
function resolvePlanned(subject, planned) {
    const defaults = defaultsOf(planned.plan);
    const results = resultsFor(subject, defaults);
    const coverage = coverageFor(subject, defaults);
    const progress = progressFor(subject, defaults);
    const failureLocation = failureLocationFor(subject, defaults);
    const problems = [results, coverage, progress, failureLocation].flatMap(problemsOf);
    if (!results.ok)
        return failed(problems);
    if (!coverage.ok)
        return failed(problems);
    if (!progress.ok)
        return failed(problems);
    if (!failureLocation.ok)
        return failed(problems);
    return succeeded(assembleSuite(subject, {
        plan: planned.plan,
        warnings: planned.warnings,
        results: results.value,
        coverage: coverage.value,
        progress: progress.value,
        failureLocation: failureLocation.value,
    }));
}
export function resolveSuite(subject) {
    const basis = basisFor(subject);
    const warnings = warningRulesFor(subject);
    if (!basis.ok)
        return failed([...basis.problems, ...problemsOf(warnings)]);
    if (!warnings.ok)
        return failed(warnings.problems);
    return resolvePlanned(subject, {
        plan: planFor(subject, basis.value),
        warnings: warnings.value,
    });
}
