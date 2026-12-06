import path from 'node:path';
import type { ProgressReader } from '../model/progress.ts';
import { failed, problemsOf, succeeded, type Outcome } from './problems.ts';
import {
  CoverageSetupKind,
  type CoverageSetup,
  type ResolvedResults,
  type ResolvedSuite,
  type ResolvedWarningRule,
} from './resolved.ts';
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
  tags: subject.config.tags ?? [],
  exclusive: subject.config.exclusive ?? false,
  steps: stepsFor(subject, parts.plan),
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
  const problems = [results, coverage, progress, failureLocation].flatMap(
    problemsOf,
  );
  if (!results.ok) return failed(problems);
  if (!coverage.ok) return failed(problems);
  if (!progress.ok) return failed(problems);
  if (!failureLocation.ok) return failed(problems);
  return succeeded(
    assembleSuite(subject, {
      plan: planned.plan,
      warnings: planned.warnings,
      results: results.value,
      coverage: coverage.value,
      progress: progress.value,
      failureLocation: failureLocation.value,
    }),
  );
}

export function resolveSuite(subject: SuiteSubject): Outcome<ResolvedSuite> {
  const basis = basisFor(subject);
  const warnings = warningRulesFor(subject);
  if (!basis.ok) return failed([...basis.problems, ...problemsOf(warnings)]);
  if (!warnings.ok) return failed(warnings.problems);
  return resolvePlanned(subject, {
    plan: planFor(subject, basis.value),
    warnings: warnings.value,
  });
}
