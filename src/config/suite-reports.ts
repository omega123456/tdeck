import type { CoverageGates } from '../model/coverage.ts';
import type {
  CoverageAdapter,
  PresetDefaults,
  ReportLocation,
} from '../plugins/contracts.ts';
import {
  didYouMean,
  failed,
  succeeded,
  unknownName,
  type Outcome,
  type Problem,
} from './problems.ts';
import {
  CoverageSetupKind,
  type CoverageSetup,
  type ResolvedResults,
} from './resolved.ts';
import type { SuiteSubject } from './suite-subject.ts';

interface PartialLocation {
  readonly format?: string;
  readonly path?: string;
}

const RESULTS_KEY = 'results';
const COVERAGE_KEY = 'coverage';
const LIST_SEPARATOR = ', ';

const locationOf = (
  configured: PartialLocation | undefined,
  fallback: ReportLocation | null | undefined,
): PartialLocation => ({
  format: configured?.format ?? fallback?.format,
  path: configured?.path ?? fallback?.path,
});

function missingFields(key: string, location: PartialLocation): string[] {
  const formatField = location.format === undefined ? [`${key}.format`] : [];
  const pathField = location.path === undefined ? [`${key}.path`] : [];
  return [...formatField, ...pathField];
}

const missingLocationProblem = (
  subject: SuiteSubject,
  key: string,
  location: PartialLocation,
): Problem =>
  subject.problem([key], {
    message: `missing ${missingFields(key, location).join(' and ')}`,
  });

export function resultsFor(
  subject: SuiteSubject,
  defaults: PresetDefaults | null,
): Outcome<ResolvedResults> {
  const location = locationOf(subject.config.results, defaults?.results);
  const missing = missingLocationProblem(subject, RESULTS_KEY, location);
  if (location.format === undefined) return failed([missing]);
  if (location.path === undefined) return failed([missing]);
  const adapters = subject.registries.resultAdapters;
  const adapter = adapters.get(location.format);
  if (adapter === undefined) {
    return failed([
      subject.problem(
        [RESULTS_KEY, 'format'],
        unknownName(adapters, location.format),
      ),
    ]);
  }
  return succeeded({
    adapter: adapter,
    path: subject.resolvePath(location.path),
  });
}

const gateProblem = (
  subject: SuiteSubject,
  adapter: CoverageAdapter,
  metric: string,
): Problem =>
  subject.problem([COVERAGE_KEY, 'gates', metric], {
    message: `coverage format "${adapter.name}" has no metric "${metric}"; it provides ${adapter.metrics.join(LIST_SEPARATOR)}`,
    suggestion: didYouMean(metric, adapter.metrics),
  });

const undeclaredMetrics = (
  gates: CoverageGates,
  adapter: CoverageAdapter,
): string[] =>
  Object.keys(gates).filter((metric) => !adapter.metrics.includes(metric));

const NOT_CONFIGURED: CoverageSetup = { kind: CoverageSetupKind.notConfigured };
const SKIPPED: CoverageSetup = { kind: CoverageSetupKind.skipped };

export function coverageFor(
  subject: SuiteSubject,
  defaults: PresetDefaults | null,
): Outcome<CoverageSetup> {
  const coverage = subject.config.coverage;
  if (coverage === undefined) return succeeded(NOT_CONFIGURED);
  if (!subject.coverageOn) return succeeded(SKIPPED);
  const location = locationOf(coverage, defaults?.coverage);
  const missing = missingLocationProblem(subject, COVERAGE_KEY, location);
  if (location.format === undefined) return failed([missing]);
  if (location.path === undefined) return failed([missing]);
  const adapters = subject.registries.coverageAdapters;
  const adapter = adapters.get(location.format);
  if (adapter === undefined) {
    return failed([
      subject.problem(
        [COVERAGE_KEY, 'format'],
        unknownName(adapters, location.format),
      ),
    ]);
  }
  const gates = coverage.gates ?? {};
  const gateProblems = undeclaredMetrics(gates, adapter).map((metric) =>
    gateProblem(subject, adapter, metric),
  );
  if (gateProblems.length > 0) return failed(gateProblems);
  return succeeded({
    kind: CoverageSetupKind.measure,
    adapter: adapter,
    path: subject.resolvePath(location.path),
    gates: gates,
  });
}
