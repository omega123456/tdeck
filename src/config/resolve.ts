import { loadPlugin, PluginLoadError } from '../plugins/load.ts';
import {
  DuplicateRegistrationError,
  type Registries,
} from '../plugins/registry.ts';
import { validateAgainst } from './issues.ts';
import type { LoadedConfig } from './load.ts';
import {
  allSucceeded,
  failed,
  problemsOf,
  succeeded,
  type Outcome,
  type Problem,
} from './problems.ts';
import type { CliOverrides, ResolvedConfig } from './resolved.ts';
import { ConfigSchema, type Config } from './schema.ts';
import { selectSuites } from './selection.ts';
import {
  overrideProblems,
  reporterSelectionFor,
  runSettingsFor,
} from './settings.ts';
import { resolveSuite } from './suite.ts';
import { containerCatalogueFor } from './suite-container.ts';
import { SuiteSubject } from './suite-subject.ts';

export * from './resolved.ts';
export { REPORTER_VARIABLE } from './settings.ts';

export interface ResolveRequest {
  readonly loaded: LoadedConfig;
  readonly registries: Registries;
  readonly overrides: CliOverrides;
  readonly reporterVariable: string | null;
}

const isPluginError = (error: unknown): error is Error =>
  error instanceof PluginLoadError ||
  error instanceof DuplicateRegistrationError;

function pluginErrorMessage(error: unknown): string {
  if (isPluginError(error)) return error.message;
  const reason = error instanceof Error ? error.message : String(error);
  return `plugin failed to load: ${reason}`;
}

interface PluginEntry {
  readonly specifier: string;
  readonly index: number;
}

async function pluginProblems(
  request: ResolveRequest,
  entry: PluginEntry,
): Promise<Problem[]> {
  try {
    await loadPlugin({
      specifier: entry.specifier,
      configDir: request.loaded.dir,
      registrars: request.registries,
    });
    return [];
  } catch (error) {
    return [
      request.loaded.source.problemAt({
        path: ['plugins', entry.index],
        message: pluginErrorMessage(error),
      }),
    ];
  }
}

async function loadConfigPlugins(
  request: ResolveRequest,
  config: Config,
): Promise<Problem[]> {
  const problems: Problem[] = [];
  for (const [index, specifier] of config.plugins.entries()) {
    problems.push(...(await pluginProblems(request, { specifier, index })));
  }
  return problems;
}

function resolveValidated(
  request: ResolveRequest,
  config: Config,
): Outcome<ResolvedConfig> {
  const settings = runSettingsFor({ ...request, config: config });
  const containers = containerCatalogueFor(
    {
      registries: request.registries,
      source: request.loaded.source,
      projectRoot: settings.projectRoot,
    },
    config,
  );
  if (!containers.ok) return failed(containers.problems);
  const shared = {
    registries: request.registries,
    source: request.loaded.source,
    settings: settings,
    containers: containers.value,
  };
  const usage = overrideProblems(request.overrides);
  const reporters = reporterSelectionFor({ ...request, config: config });
  const suites = allSucceeded(
    Object.entries(config.suites).map(([key, suite]) =>
      resolveSuite(new SuiteSubject(key, suite, shared)),
    ),
  );
  const selectable = Object.entries(config.suites).map(([key, suite]) => ({
    key: key,
    tags: suite.tags ?? [],
  }));
  const selection = selectSuites(selectable, request.overrides.selection);
  const problems = [
    ...problemsOf(reporters),
    ...problemsOf(suites),
    ...usage,
    ...problemsOf(selection),
  ];
  if (!reporters.ok) return failed(problems);
  if (!suites.ok) return failed(problems);
  if (!selection.ok) return failed(problems);
  if (usage.length > 0) return failed(problems);
  return succeeded({
    settings: settings,
    reporters: reporters.value,
    suites: suites.value.filter((suite) => selection.value.keys.has(suite.key)),
    scope: selection.value.scope,
  });
}

export async function resolveConfig(
  request: ResolveRequest,
): Promise<Outcome<ResolvedConfig>> {
  const config = validateAgainst(ConfigSchema, request.loaded.data, {
    source: request.loaded.source,
    prefix: [],
  });
  if (!config.ok) return config;
  const pluginLoadProblems = await loadConfigPlugins(request, config.value);
  if (pluginLoadProblems.length > 0) return failed(pluginLoadProblems);
  return resolveValidated(request, config.value);
}
