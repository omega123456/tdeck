import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { expect, test } from 'vitest';

const REPO_ROOT = path.join(import.meta.dirname, '..', '..');
const PACKAGE_JSON = path.join(REPO_ROOT, 'package.json');
const CONTENTS_HEADER = 'Tarball Contents';
const DETAILS_HEADER = 'Tarball Details';
const PNPM_BIN = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const RELATIVE_PATH_PREFIX = './';

const SCRIPTS_PNPM_BLOCKS_FOR_GIT_INSTALLS = [
  'preinstall',
  'install',
  'postinstall',
  'prepare',
  'prepublish',
  'prepack',
  'postpack',
];

const REQUIRED_ENTRIES = [
  'package.json',
  'LICENSE',
  'README.md',
  'assets/nextest-tool-config.toml',
  'schema/config.json',
  'schema/report.json',
  'dist/cli/index.js',
  'dist/index.js',
  'dist/index.d.ts',
  'dist/runner-reporters/vitest.js',
  'dist/runner-reporters/vitest.d.ts',
  'dist/runner-reporters/jest.js',
  'dist/runner-reporters/jest.d.ts',
  'dist/runner-reporters/playwright.js',
  'dist/runner-reporters/playwright.d.ts',
];

const FORBIDDEN_PREFIXES = [
  'src/',
  'tests/',
  'examples/',
  'scripts/',
  'eslint-rules/',
  '.agent/',
  'coverage/',
  'test-results/',
];

function packedFiles(): string[] {
  const output = execFileSync(PNPM_BIN, ['pack', '--dry-run'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  const lines = output.split(/\r?\n/).map((line) => line.trim());
  const start = lines.indexOf(CONTENTS_HEADER);
  const end = lines.indexOf(DETAILS_HEADER);
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  return lines.slice(start + 1, end).filter((line) => line.length > 0);
}

const isAllowedByWhitelist = (
  entry: string,
  whitelist: readonly string[],
): boolean => {
  if (entry === 'package.json') return true;
  return whitelist.some(
    (allowed) => entry === allowed || entry.startsWith(`${allowed}/`),
  );
};

const readManifest = () => JSON.parse(readFileSync(PACKAGE_JSON, 'utf8'));

test('pnpm pack --dry-run contents match package.json files whitelist and include all published entries', () => {
  const manifest = readManifest();
  const whitelist: readonly string[] = manifest.files;
  const files = packedFiles();

  for (const required of REQUIRED_ENTRIES) {
    expect(files, required).toContain(required);
  }
  for (const file of files) {
    expect(isAllowedByWhitelist(file, whitelist), file).toBe(true);
    for (const prefix of FORBIDDEN_PREFIXES) {
      expect(file.startsWith(prefix), file).toBe(false);
    }
  }
});

test('package.json declares no lifecycle scripts, so pnpm installs a release tag without an allowBuilds entry', () => {
  const scriptNames = Object.keys(readManifest().scripts);

  for (const blocked of SCRIPTS_PNPM_BLOCKS_FOR_GIT_INSTALLS) {
    expect(scriptNames, blocked).not.toContain(blocked);
  }
});

test('bin targets have no ./ prefix, so npm publish keeps the tdeck command instead of stripping it as invalid', () => {
  const binTargets: string[] = Object.values(readManifest().bin);

  for (const target of binTargets) {
    expect(target.startsWith(RELATIVE_PATH_PREFIX), target).toBe(false);
  }
});

test('every conditional export has a default condition, so require.resolve() can load it', () => {
  const exportTargets = Object.entries(readManifest().exports);
  const conditionalExports = exportTargets.filter(
    ([, target]) => typeof target === 'object',
  );

  for (const [subpath, conditions] of conditionalExports) {
    expect(conditions, subpath).toHaveProperty('default');
  }
});
