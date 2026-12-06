import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { onTestFinished } from 'vitest';
import { loadConfig } from '../../src/config/load.ts';
import type { Outcome, Problem } from '../../src/config/problems.ts';
import {
  NO_OVERRIDES,
  resolveConfig,
  type CliOverrides,
  type ResolvedConfig,
  type ResolvedSuite,
} from '../../src/config/resolve.ts';
import type { SelectionFilters } from '../../src/model/run.ts';
import type { Registries } from '../../src/plugins/registry.ts';
import { fakeRegistries } from '../fakes.ts';

export const CONFIG_FILE = 'tdeck.yml';

export type ProjectFiles = Readonly<Record<string, string>>;

export function projectWith(files: ProjectFiles): string {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'tdeck-')));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  Object.entries(files).forEach(([name, content]) => {
    const file = path.join(root, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  });
  return root;
}

export const yaml = (...lines: string[]): string => `${lines.join('\n')}\n`;

export interface ResolveOptions {
  readonly files?: ProjectFiles;
  readonly configName?: string;
  readonly overrides?: Partial<CliOverrides>;
  readonly selection?: Partial<SelectionFilters>;
  readonly reporterVariable?: string | null;
  readonly registries?: Registries;
}

export interface ResolvedProject {
  readonly root: string;
  readonly outcome: Outcome<ResolvedConfig>;
}

const overridesFrom = (options: ResolveOptions): CliOverrides => ({
  ...NO_OVERRIDES,
  ...options.overrides,
  selection: { ...NO_OVERRIDES.selection, ...options.selection },
});

export async function resolveProject(
  configText: string,
  options: ResolveOptions = {},
): Promise<ResolvedProject> {
  const configName = options.configName ?? CONFIG_FILE;
  const root = projectWith({ ...options.files, [configName]: configText });
  const loaded = loadConfig(path.join(root, configName));
  if (!loaded.ok) return { root: root, outcome: loaded };
  const outcome = await resolveConfig({
    loaded: loaded.value,
    registries: options.registries ?? fakeRegistries(),
    overrides: overridesFrom(options),
    reporterVariable: options.reporterVariable ?? null,
  });
  return { root: root, outcome: outcome };
}

export function resolvedValue(
  outcome: Outcome<ResolvedConfig>,
): ResolvedConfig {
  if (!outcome.ok) {
    throw new Error(
      `expected a resolved config: ${JSON.stringify(outcome.problems)}`,
    );
  }
  return outcome.value;
}

export function problemsIn(outcome: Outcome<unknown>): readonly Problem[] {
  if (outcome.ok) throw new Error('expected config problems');
  return outcome.problems;
}

export function suiteNamed(config: ResolvedConfig, key: string): ResolvedSuite {
  const suite = config.suites.find((candidate) => candidate.key === key);
  if (suite === undefined) throw new Error(`no resolved suite ${key}`);
  return suite;
}

export const problemSummary = (problem: Problem) => ({
  path: problem.path,
  message: problem.message,
  suggestion: problem.suggestion,
});
