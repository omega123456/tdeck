import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, expect, test } from 'vitest';
import { CommandKind } from '../../src/plugins/contracts.ts';
import {
  MissingBinaryError,
  resolvePackageBinary,
} from '../../src/presets/node-bin.ts';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tdeck-bin-'));
  tempDirs.push(dir);
  return dir;
}

function installFakePackage(
  root: string,
  name: string,
  manifest: Record<string, unknown>,
): string {
  const pkgDir = path.join(root, 'node_modules', name);
  mkdirSync(pkgDir, { recursive: true });
  writeFileSync(path.join(pkgDir, 'package.json'), JSON.stringify(manifest));
  return pkgDir;
}

test('resolvePackageBinary resolves string and map bin fields and hoists from parent node_modules', () => {
  const root = tempDir();
  const childCwd = path.join(root, 'packages', 'web');
  mkdirSync(childCwd, { recursive: true });
  const jestDir = installFakePackage(root, 'jest', { bin: './bin/jest.js' });
  const pwDir = installFakePackage(root, '@playwright/test', {
    bin: { playwright: 'cli.js' },
  });

  const jestCmd = resolvePackageBinary(
    { packageName: 'jest', binary: 'jest', args: ['--json'] },
    childCwd,
  );
  expect(jestCmd).toEqual({
    kind: CommandKind.argv,
    argv: [process.execPath, path.join(jestDir, 'bin/jest.js'), '--json'],
  });

  const pwCmd = resolvePackageBinary(
    { packageName: '@playwright/test', binary: 'playwright', args: ['test'] },
    childCwd,
  );
  expect(pwCmd).toEqual({
    kind: CommandKind.argv,
    argv: [process.execPath, path.join(pwDir, 'cli.js'), 'test'],
  });
});

test('resolvePackageBinary throws MissingBinaryError for missing packages or missing bin entries', () => {
  const root = tempDir();
  expect(() =>
    resolvePackageBinary(
      { packageName: 'nonexistent-runner', binary: 'run', args: [] },
      root,
    ),
  ).toThrow(MissingBinaryError);

  installFakePackage(root, 'broken-runner', { bin: { other: 'other.js' } });
  expect(() =>
    resolvePackageBinary(
      { packageName: 'broken-runner', binary: 'wanted', args: [] },
      root,
    ),
  ).toThrow(MissingBinaryError);
});
