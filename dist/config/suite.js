import path from 'node:path';
import { failed, problemsOf, succeeded } from "./problems.js";
import { CoverageSetupKind, } from "./resolved.js";
import { suiteContainerFor } from "./suite-container.js";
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
    container: parts.container,
    tags: subject.config.tags ?? [],
    exclusive: subject.config.exclusive ?? false,
    steps: parts.steps,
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
    const steps = stepsFor(subject, planned);
    const problems = [
        steps,
        results,
        coverage,
        progress,
        failureLocation,
    ].flatMap(problemsOf);
    if (!steps.ok)
        return failed(problems);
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
        container: planned.container,
        steps: steps.value,
        warnings: planned.warnings,
        results: results.value,
        coverage: coverage.value,
        progress: progress.value,
        failureLocation: failureLocation.value,
    }));
}
const containerOf = (subject) => suiteContainerFor(subject.containerScope, {
    key: subject.key,
    reference: subject.config.container,
    path: subject.path(['container']),
    catalogue: subject.shared.containers,
});
export function resolveSuite(subject) {
    const basis = basisFor(subject);
    const warnings = warningRulesFor(subject);
    const container = containerOf(subject);
    const problems = [basis, warnings, container].flatMap(problemsOf);
    if (!basis.ok)
        return failed(problems);
    if (!warnings.ok)
        return failed(problems);
    if (!container.ok)
        return failed(problems);
    return resolvePlanned(subject, {
        plan: planFor(subject, basis.value),
        container: container.value,
        warnings: warnings.value,
    });
}
