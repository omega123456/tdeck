import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { RUNNER_REPORTERS_DIR } from '../../src/presets/shared.ts';

const RUNTIME_IMPORT = /^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gm;
const SAME_DIRECTORY = './';
const NODE_BUILTIN = 'node:';

const runtimeImportsOf = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(RUNTIME_IMPORT)].map(
    (match) => match[1],
  );

const isStageable = (specifier: string): boolean =>
  specifier.startsWith(SAME_DIRECTORY) || specifier.startsWith(NODE_BUILTIN);

test('runner reporters only load modules from their own directory or Node, so they work when staged into a container', () => {
  const files = readdirSync(RUNNER_REPORTERS_DIR).map((name) =>
    path.join(RUNNER_REPORTERS_DIR, name),
  );
  const outsideImports = files.flatMap((file) =>
    runtimeImportsOf(file)
      .filter((specifier) => !isStageable(specifier))
      .map((specifier) => `${path.basename(file)} -> ${specifier}`),
  );
  expect(files.length).toBeGreaterThan(0);
  expect(outsideImports).toEqual([]);
});
