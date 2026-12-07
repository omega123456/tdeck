import path from 'node:path';
import type { ProgressReader } from '../model/progress.ts';
import { failed, problemsOf, succeeded, type Outcome } from './problems.ts';
import {
  CoverageSetupKind,
  type CoverageSetup,
  type ResolvedContainer,
  type ResolvedResults,
  type ResolvedSuite,
  type ResolvedWarningRule,
  type SuiteStep,
} from './resolved.ts';
import { suiteContainerFor } from './suite-container.ts';
import { basisFor, warningRulesFor } from './suite-basis.ts';
import { failureLocationFor, progressFor } from './suite-readers.ts';
import { coverageFor, resultsFor } from './suite-reports.ts';
import {
  defaultsOf,
  planFor,
  runnerLabel,
  stepsFor,
  type SuitePlan,
} from './suite-steps.ts';
import type { SuiteSubject } from './suite-subject.ts';

const LOGS_DIR = 'logs';
const LOG_EXTENSION = '.log';

interface SuiteParts {
  readonly plan: SuitePlan;
  readonly container: ResolvedContainer | null;
  readonly steps: readonly SuiteStep[];
  readonly warnings: readonly ResolvedWarningRule[];
  readonly results: ResolvedResults;
  readonly coverage: CoverageSetup;
  readonly progress: ProgressReader;
  readonly failureLocation: RegExp | null;
}

const reportFilesOf = (
  results: ResolvedResults,
  coverage: CoverageSetup,
): string[] =>
  coverage.kind === CoverageSetupKind.measure
    ? [results.path, coverage.path]
    : [results.path];

const assembleSuite = (
  subject: SuiteSubject,
  parts: SuiteParts,
): ResolvedSuite => ({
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
  logPath: path.join(
    subject.shared.settings.outputDir,
    LOGS_DIR,
    `${subject.key}${LOG_EXTENSION}`,
  ),
});

interface PlannedSuite {
  readonly plan: SuitePlan;
  readonly container: ResolvedContainer | null;
  readonly warnings: readonly ResolvedWarningRule[];
}

function resolvePlanned(
  subject: SuiteSubject,
  planned: PlannedSuite,
): Outcome<ResolvedSuite> {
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
  if (!steps.ok) return failed(problems);
  if (!results.ok) return failed(problems);
  if (!coverage.ok) return failed(problems);
  if (!progress.ok) return failed(problems);
  if (!failureLocation.ok) return failed(problems);
  return succeeded(
    assembleSuite(subject, {
      plan: planned.plan,
      container: planned.container,
      steps: steps.value,
      warnings: planned.warnings,
      results: results.value,
      coverage: coverage.value,
      progress: progress.value,
      failureLocation: failureLocation.value,
    }),
  );
}

const containerOf = (
  subject: SuiteSubject,
): Outcome<ResolvedContainer | null> =>
  suiteContainerFor(subject.containerScope, {
    key: subject.key,
    reference: subject.config.container,
    path: subject.path(['container']),
    catalogue: subject.shared.containers,
  });

export function resolveSuite(subject: SuiteSubject): Outcome<ResolvedSuite> {
  const basis = basisFor(subject);
  const warnings = warningRulesFor(subject);
  const container = containerOf(subject);
  const problems = [basis, warnings, container].flatMap(problemsOf);
  if (!basis.ok) return failed(problems);
  if (!warnings.ok) return failed(problems);
  if (!container.ok) return failed(problems);
  return resolvePlanned(subject, {
    plan: planFor(subject, basis.value),
    container: container.value,
    warnings: warnings.value,
  });
}
