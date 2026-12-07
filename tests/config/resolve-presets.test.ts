import path from 'node:path';
import { expect, test } from 'vitest';
import {
  argvCommand,
  packageBinaryCommand,
  shellCommand,
} from '../../src/plugins/contracts.ts';
import {
  problemsIn,
  problemSummary,
  resolvedValue,
  resolveProject,
  suiteNamed,
  yaml,
} from './project.ts';

const CARGO_LINE = 5;

test('presetOptions are validated by the preset schema and applied to every step', async () => {
  const valid = await resolveProject(
    yaml(
      'suites:',
      '  backend:',
      '    preset: nextest',
      '    presetOptions:',
      '      cargo: [rustup, run, stable, cargo]',
      '      testArgs: [--features, test-utils]',
      '    coverage: {}',
    ),
  );
  const backend = suiteNamed(resolvedValue(valid.outcome), 'backend');
  expect(backend.steps.map((step) => step.command)).toEqual([
    argvCommand(['rustup', 'run', 'stable', 'cargo', 'llvm-cov', 'clean']),
    argvCommand([
      'rustup',
      'run',
      'stable',
      'cargo',
      'nextest',
      'run',
      '--features',
      'test-utils',
    ]),
    argvCommand([
      'rustup',
      'run',
      'stable',
      'cargo',
      'llvm-cov',
      'report',
      path.join(valid.root, 'test-results', 'backend-coverage.json'),
    ]),
  ]);
  const invalid = await resolveProject(
    yaml(
      'suites:',
      '  backend:',
      '    preset: nextest',
      '    presetOptions:',
      '      cargo: rustup',
      '      jobs: 4',
    ),
  );
  const problems = problemsIn(invalid.outcome);
  expect(problems.map(problemSummary)).toEqual([
    {
      path: 'suites.backend.presetOptions.cargo',
      message: 'expected Array, got "rustup"',
      suggestion: null,
    },
    {
      path: 'suites.backend.presetOptions.jobs',
      message: 'unknown key "jobs"',
      suggestion: null,
    },
  ]);
  expect(problems[0].location).toHaveProperty('line', CARGO_LINE);
});

test('a command override is rejected for a preset that builds its own command', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  backend:',
      '    preset: nextest',
      '    command: [cargo, test]',
    ),
  );
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: 'suites.backend.command',
      message:
        'preset "nextest" builds its own command, so command cannot be set',
      suggestion: null,
    },
  ]);
});

test('a string command on an argument-injecting preset is rejected with the array form as hint', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  frontend:',
      '    preset: vitest',
      '    command: "pnpm exec  vitest"',
    ),
  );
  expect(problemsIn(outcome).map(problemSummary)).toEqual([
    {
      path: 'suites.frontend.command',
      message:
        'preset "vitest" adds report arguments, so command must be an argument list',
      suggestion: 'write it as an argument list: [pnpm, exec, vitest]',
    },
  ]);
});

test('string commands run through the shell on presets that inject nothing and on suites without a preset', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  make:',
      '    preset: shell-runner',
      '    command: "make test-all"',
      '  legacy:',
      '    command: "./gradlew test"',
      '    results: { format: junit, path: "build/test-results/*.xml" }',
    ),
  );
  const config = resolvedValue(outcome);
  expect(suiteNamed(config, 'make').steps[0].command).toEqual(
    shellCommand('make test-all'),
  );
  expect(suiteNamed(config, 'legacy').steps[0].command).toEqual(
    shellCommand('./gradlew test'),
  );
});

test('report options go before -- and passthrough arguments after it under a command override', async () => {
  const { root, outcome } = await resolveProject(
    yaml(
      'suites:',
      '  api:',
      '    preset: go',
      '    command: [gotestsum, --format, dots, --, ./pkg/...]',
      '    coverage: {}',
      '  frontend:',
      '    preset: vitest',
      '    command: [pnpm, exec, vitest, run, --project, unit]',
    ),
  );
  const config = resolvedValue(outcome);
  const output = (file: string) => path.join(root, 'test-results', file);
  expect(suiteNamed(config, 'api').steps[0].command).toEqual(
    argvCommand([
      'gotestsum',
      '--format',
      'dots',
      `--junitfile=${output('api-junit.xml')}`,
      '--',
      './pkg/...',
      `-coverprofile=${output('api-coverage.out')}`,
    ]),
  );
  expect(suiteNamed(config, 'frontend').steps[0].command).toEqual(
    argvCommand([
      'pnpm',
      'exec',
      'vitest',
      'run',
      '--project',
      'unit',
      `--outputFile.junit=${output('frontend-junit.xml')}`,
    ]),
  );
});

test('without an override the preset base command stays a symbolic package binary', async () => {
  const { root, outcome } = await resolveProject(
    yaml('suites:', '  frontend:', '    preset: vitest'),
  );
  const frontend = suiteNamed(resolvedValue(outcome), 'frontend');
  expect(frontend.steps).toEqual([
    {
      role: 'main',
      command: packageBinaryCommand({
        packageName: 'vitest',
        binary: 'vitest',
        args: [
          'run',
          `--outputFile.junit=${path.join(root, 'test-results', 'frontend-junit.xml')}`,
        ],
      }),
      cwd: root,
      env: { FORCE_COLOR: '0' },
      phase: 'running',
      runsAfterMainFailure: false,
      container: null,
    },
  ]);
});

test('preset environment variables merge under the suite env', async () => {
  const { outcome } = await resolveProject(
    yaml(
      'suites:',
      '  api:',
      '    preset: go',
      '    env: { GOFLAGS: -race, API_URL: "http://localhost" }',
    ),
  );
  expect(suiteNamed(resolvedValue(outcome), 'api').steps[0].env).toEqual({
    GOFLAGS: '-race',
    API_URL: 'http://localhost',
  });
});
