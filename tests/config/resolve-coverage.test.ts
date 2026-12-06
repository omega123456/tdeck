import path from 'node:path';
import { expect, test } from 'vitest';
import type { CoverageSetup } from '../../src/config/resolve.ts';
import {
  problemsIn,
  problemSummary,
  resolvedValue,
  resolveProject,
  suiteNamed,
  yaml,
} from './project.ts';

const LINES_GATE = 90;

const coverageSummary = (setup: CoverageSetup) =>
  setup.kind === 'measure'
    ? {
        kind: setup.kind,
        format: setup.adapter.name,
        path: setup.path,
        gates: setup.gates,
      }
    : { kind: setup.kind };

test('without a coverage block there is no coverage wiring', async () => {
  const { root, outcome } = await resolveProject(
    yaml('suites:', '  frontend:', '    preset: vitest'),
  );
  const frontend = suiteNamed(resolvedValue(outcome), 'frontend');
  expect(frontend.coverage).toEqual({ kind: 'not configured' });
  expect(JSON.stringify(frontend.steps)).not.toContain('--coverage');
  expect(frontend.reportFiles).toEqual([
    path.join(root, 'test-results', 'frontend-junit.xml'),
  ]);
});

test('an empty coverage block turns on the preset wiring and measures ungated', async () => {
  const { root, outcome } = await resolveProject(
    yaml('suites:', '  frontend:', '    preset: vitest', '    coverage: {}'),
  );
  const frontend = suiteNamed(resolvedValue(outcome), 'frontend');
  const summaryPath = path.join(
    root,
    'test-results',
    'coverage',
    'frontend',
    'coverage-summary.json',
  );
  expect(coverageSummary(frontend.coverage)).toEqual({
    kind: 'measure',
    format: 'istanbul-summary',
    path: summaryPath,
    gates: {},
  });
  expect(JSON.stringify(frontend.steps)).toContain('--coverage.enabled=true');
  expect(frontend.reportFiles).toEqual([
    path.join(root, 'test-results', 'frontend-junit.xml'),
    summaryPath,
  ]);
});

test('--no-coverage reaches the preset before it resolves and skips measurement', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  frontend:',
      '    preset: vitest',
      '    coverage: { gates: { lines: 90 } }',
      '  backend:',
      '    preset: nextest',
      '    coverage: {}',
    ),
    { overrides: { coverage: false } },
  );
  const config = resolvedValue(outcome);
  const frontend = suiteNamed(config, 'frontend');
  expect(frontend.coverage).toEqual({ kind: 'skipped' });
  expect(JSON.stringify(frontend.steps)).not.toContain('--coverage');
  expect(suiteNamed(config, 'backend').steps.map((step) => step.role)).toEqual([
    'main',
  ]);
  expect(config.settings.coverage).toBe(false);
});

test('gate metrics are checked against the coverage format the preset supplies', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  backend:',
      '    preset: nextest',
      '    coverage: { gates: { lines: 90, statements: 90, region: 80 } }',
    ),
  );
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: 'suites.backend.coverage.gates.statements',
      message:
        'coverage format "llvm-json" has no metric "statements"; it provides lines, functions, regions',
      suggestion: null,
    },
    {
      path: 'suites.backend.coverage.gates.region',
      message:
        'coverage format "llvm-json" has no metric "region"; it provides lines, functions, regions',
      suggestion: 'did you mean "regions"?',
    },
  ]);
});

test('a user coverage format replaces the preset format for gate checks and resolves against the suite cwd', async () => {
  const { root, outcome } = await resolveProject(
    yaml(
      'suites:',
      '  backend:',
      '    preset: nextest',
      '    cwd: src-tauri',
      '    coverage:',
      '      format: lcov',
      '      path: coverage/lcov.info',
      '      gates: { branches: 90 }',
    ),
  );
  const backend = suiteNamed(resolvedValue(outcome), 'backend');
  expect(coverageSummary(backend.coverage)).toEqual({
    kind: 'measure',
    format: 'lcov',
    path: path.join(root, 'src-tauri', 'coverage', 'lcov.info'),
    gates: { branches: LINES_GATE },
  });
});

test('suites without a preset must name a coverage format and path, and formats must be registered', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  legacy:',
      '    command: [./gradlew, test]',
      '    results: { format: junit, path: out.xml }',
      '    coverage: { gates: { lines: 70 } }',
      '  other:',
      '    command: [./gradlew, test]',
      '    results: { format: junit, path: out.xml }',
      '    coverage: { format: lcv, path: lcov.info }',
      '  pathless:',
      '    command: [./gradlew, test]',
      '    results: { format: junit, path: out.xml }',
      '    coverage: { format: lcov }',
    ),
  );
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: 'suites.legacy.coverage',
      message: 'missing coverage.format and coverage.path',
      suggestion: null,
    },
    {
      path: 'suites.other.coverage.format',
      message: 'unknown coverage format "lcv"',
      suggestion: 'did you mean "lcov"?',
    },
    {
      path: 'suites.pathless.coverage',
      message: 'missing coverage.path',
      suggestion: null,
    },
  ]);
});

test('results come from the preset unless overridden, and are required without a preset', async () => {
  const { root, outcome } = await resolveProject(
    yaml(
      'suites:',
      '  frontend:',
      '    preset: vitest',
      '    results: { path: reports/custom.xml }',
    ),
  );
  const frontend = suiteNamed(resolvedValue(outcome), 'frontend');
  expect(frontend.results.adapter.name).toBe('junit');
  expect(frontend.results.path).toBe(path.join(root, 'reports', 'custom.xml'));
  const invalid = await resolveProject(
    yaml(
      'suites:',
      '  bare:',
      '    command: [make]',
      '  typo:',
      '    command: [make]',
      '    results: { format: junti, path: out.xml }',
      '  formatless:',
      '    command: [make]',
      '    results: { path: out.xml }',
    ),
  );
  expect(problemsIn(invalid.outcome).map(problemSummary)).toEqual([
    {
      path: 'suites.bare.results',
      message: 'missing results.format and results.path',
      suggestion: null,
    },
    {
      path: 'suites.typo.results.format',
      message: 'unknown result format "junti"',
      suggestion: 'did you mean "junit"?',
    },
    {
      path: 'suites.formatless.results',
      message: 'missing results.format',
      suggestion: null,
    },
  ]);
});
