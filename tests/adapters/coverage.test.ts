import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { coberturaAdapter } from '../../src/adapters/coverage/cobertura.ts';
import { goCoverprofileAdapter } from '../../src/adapters/coverage/go-coverprofile.ts';
import { istanbulSummaryAdapter } from '../../src/adapters/coverage/istanbul-summary.ts';
import { lcovAdapter } from '../../src/adapters/coverage/lcov.ts';
import { llvmJsonAdapter } from '../../src/adapters/coverage/llvm-json.ts';
import { fixture } from '../builders.ts';
import { sameHostPath } from '../fakes.ts';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tdeck-cov-'));
  tempDirs.push(dir);
  return dir;
}

test('istanbul-summary reads totals and per-file metrics from vitest and jest fixtures', async () => {
  expect(istanbulSummaryAdapter.metrics).toEqual([
    'lines',
    'functions',
    'statements',
    'branches',
  ]);
  const summary = await istanbulSummaryAdapter.read({
    file: fixture('istanbul-summary.json'),
    cwd: '/project',
    projectRoot: '/project',
    toHost: sameHostPath,
  });
  expect(summary).toEqual({
    totals: { lines: 93, functions: 88, statements: 92, branches: 85 },
    files: [
      {
        file: 'src/lib/query.ts',
        values: { lines: 98, functions: 100, statements: 97.27, branches: 90 },
      },
      {
        file: 'src/lib/ipc.ts',
        values: { lines: 80, functions: 70, statements: 80, branches: 75 },
      },
      {
        file: 'src/stores/tabs.ts',
        values: { lines: 85, functions: 90, statements: 88.63, branches: 80 },
      },
    ],
  });

  const jestSummary = await istanbulSummaryAdapter.read({
    file: fixture('jest-coverage-summary.json'),
    cwd: '/project',
    projectRoot: '/project',
    toHost: sameHostPath,
  });
  expect(jestSummary?.totals.lines).toBeGreaterThan(0);
});

test('llvm-json reads lines, functions, and regions and returns null when data is empty', async () => {
  expect(llvmJsonAdapter.metrics).toEqual(['lines', 'functions', 'regions']);
  const summary = await llvmJsonAdapter.read({
    file: fixture('llvm-summary.json'),
    cwd: '/project',
    projectRoot: '/project',
    toHost: sameHostPath,
  });
  expect(summary).toEqual({
    totals: { lines: 91.82, functions: 92.54, regions: 84 },
    files: [
      {
        file: 'src-tauri/src/actions.rs',
        values: { lines: 98.01, functions: 100, regions: 95 },
      },
      {
        file: 'src-tauri/src/watch/mod.rs',
        values: { lines: 87, functions: 85, regions: 74 },
      },
    ],
  });

  const dir = tempDir();
  const emptyFile = path.join(dir, 'empty.json');
  writeFileSync(emptyFile, JSON.stringify({ data: [] }));
  expect(
    await llvmJsonAdapter.read({
      file: emptyFile,
      cwd: dir,
      projectRoot: dir,
      toHost: sameHostPath,
    }),
  ).toBeNull();
});

test('cobertura reads lines-only and lines-plus-branches fixtures from pytest and phpunit', async () => {
  expect(coberturaAdapter.metrics).toEqual(['lines', 'branches']);

  const pytestLines = await coberturaAdapter.read({
    file: fixture('pytest-coverage.xml'),
    cwd: '/project',
    projectRoot: '/project',
    toHost: sameHostPath,
  });
  expect(pytestLines?.totals).toEqual({ lines: 78.26 });
  expect(
    pytestLines?.files.find((entry) => entry.file === 'sample/calc.py')?.values,
  ).toEqual({ lines: 60 });

  const pytestBranches = await coberturaAdapter.read({
    file: fixture('pytest-coverage-branch.xml'),
    cwd: '/project',
    projectRoot: '/project',
    toHost: sameHostPath,
  });
  expect(pytestBranches?.totals).toEqual({ lines: 78.26, branches: 25 });
  expect(
    pytestBranches?.files.find((entry) => entry.file === 'sample/calc.py')
      ?.values,
  ).toEqual({ lines: 60, branches: 25 });

  const phpunit = await coberturaAdapter.read({
    file: fixture('phpunit-coverage.xml'),
    cwd: '/work',
    projectRoot: '/work',
    toHost: sameHostPath,
  });
  expect(phpunit?.totals).toEqual({ lines: 42.86 });
  expect(phpunit?.files).toEqual([
    { file: 'src/Calculator.php', values: { lines: 42.86 } },
  ]);
});

test('lcov parses LF/LH, FNF/FNH, and BRF/BRH across records', async () => {
  expect(lcovAdapter.metrics).toEqual(['lines', 'functions', 'branches']);
  const summary = await lcovAdapter.read({
    file: fixture('vitest-lcov.info'),
    cwd: '/project',
    projectRoot: '/project',
    toHost: sameHostPath,
  });
  expect(summary).toEqual({
    totals: { lines: 66.67, functions: 75, branches: 25 },
    files: [
      {
        file: 'src/math.js',
        values: { lines: 60, functions: 66.67, branches: 25 },
      },
      {
        file: 'src/text.js',
        values: { lines: 100, functions: 100, branches: 100 },
      },
    ],
  });
});

test('go-coverprofile resolves module paths and computes statement coverage', async () => {
  expect(goCoverprofileAdapter.metrics).toEqual(['statements']);
  const goDir = fixture('go');
  const summary = await goCoverprofileAdapter.read({
    file: fixture('go/coverage.out'),
    cwd: goDir,
    projectRoot: goDir,
    toHost: sameHostPath,
  });
  expect(summary).toEqual({
    totals: { statements: 42.86 },
    files: [{ file: 'calc/calc.go', values: { statements: 42.86 } }],
  });

  const dir = tempDir();
  const profile = path.join(dir, 'cov.out');
  writeFileSync(
    profile,
    [
      'mode: count',
      'other.org/pkg/file.go:1.1,2.1 2 0',
      'other.org/pkg/file.go:1.1,2.1 2 3',
    ].join('\n'),
  );
  const withoutMod = await goCoverprofileAdapter.read({
    file: profile,
    cwd: dir,
    projectRoot: dir,
    toHost: sameHostPath,
  });
  expect(withoutMod?.totals).toEqual({ statements: 100 });
});
