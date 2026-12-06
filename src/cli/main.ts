import { readFileSync } from 'node:fs';
import { looseObject, parse, string } from 'valibot';
import { createBuiltinRegistries } from '../builtins.ts';
import { discoverConfig } from '../config/discover.ts';
import { loadConfig } from '../config/load.ts';
import {
  REPORTER_VARIABLE,
  resolveConfig,
  type ResolvedConfig,
} from '../config/resolve.ts';
import { inLineOrder, type Outcome, type Problem } from '../config/problems.ts';
import { verdictOf } from '../model/verdict.ts';
import type { OutputStream } from '../plugins/contracts.ts';
import type { Registries } from '../plugins/registry.ts';
import { chooseReporters } from '../reporters/choose.ts';
import {
  CONFIG_ERROR_EXIT_CODE,
  presentConfigErrors,
} from '../reporters/view/config-errors.ts';
import type { ExitFunction, SignalSource } from '../run/interrupt.ts';
import { runSuites } from '../run/scheduler.ts';
import {
  CliActionKind,
  parseFlags,
  USAGE_TEXT,
  type RunAction,
} from './flags.ts';

export const OK_EXIT_CODE = 0;
export const INTERNAL_ERROR_EXIT_CODE = 3;

const DEBUG_VARIABLE = 'TDECK_DEBUG';
const DEBUG_ENABLED = '1';
const PACKAGE_JSON_URL = new URL('../../package.json', import.meta.url);
const PackageSchema = looseObject({ version: string() });

export interface MainOptions {
  readonly argv: readonly string[];
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly stdout: OutputStream;
  readonly stderr: OutputStream;
  readonly cwd: string;
  readonly signalSource: SignalSource;
  readonly exit: ExitFunction;
  readonly platform?: NodeJS.Platform;
  readonly toolVersion?: string;
  readonly registries?: Registries;
  readonly now?: () => Date;
}

const packageVersion = (): string =>
  parse(PackageSchema, JSON.parse(readFileSync(PACKAGE_JSON_URL, 'utf8')))
    .version;

const reporterEnvValue = (
  env: Readonly<Record<string, string | undefined>>,
): string | null => {
  const value = env[REPORTER_VARIABLE];
  if (value === undefined || value.length === 0) return null;
  return value;
};

function reportProblems(
  problems: readonly Problem[],
  options: MainOptions,
): number {
  presentConfigErrors({
    problems: inLineOrder(problems),
    cwd: options.cwd,
    stdout: options.stdout,
    stderr: options.stderr,
    env: options.env,
    platform: options.platform,
  });
  return CONFIG_ERROR_EXIT_CODE;
}

const singleLine = (text: string): string => text.split(/\r?\n/, 1)[0] ?? text;

function writeInternalError(error: unknown, options: MainOptions): void {
  const message =
    error instanceof Error
      ? singleLine(error.message)
      : singleLine(String(error));
  options.stderr.write(`tdeck: internal error: ${message}\n`);
  const debug = options.env[DEBUG_VARIABLE] === DEBUG_ENABLED;
  if (!debug) return;
  if (error instanceof Error && error.stack !== undefined) {
    options.stderr.write(`${error.stack}\n`);
  }
}

async function loadAndResolve(
  options: MainOptions,
  action: RunAction,
  registries: Registries,
): Promise<Outcome<ResolvedConfig>> {
  const discovered = discoverConfig({
    cwd: options.cwd,
    explicitPath: action.configPath,
  });
  if (!discovered.ok) return discovered;
  const loaded = loadConfig(discovered.value);
  if (!loaded.ok) return loaded;
  return resolveConfig({
    loaded: loaded.value,
    registries: registries,
    overrides: action.overrides,
    reporterVariable: reporterEnvValue(options.env),
  });
}

async function executeRun(
  options: MainOptions,
  config: ResolvedConfig,
  registries: Registries,
): Promise<number> {
  const toolVersion = options.toolVersion ?? packageVersion();
  const chosen = chooseReporters({
    selection: config.reporters,
    registry: registries.reporters,
    platform: options.platform,
    context: {
      stdout: options.stdout,
      stderr: options.stderr,
      outputDir: config.settings.outputDir,
      projectRoot: config.settings.projectRoot,
      env: options.env,
      title: config.settings.title,
      failOnWarnings: config.settings.failOnWarnings,
      toolVersion: toolVersion,
    },
  });
  const run = await runSuites({
    config: config,
    reporters: chosen,
    interrupts: { source: options.signalSource, exit: options.exit },
    platform: options.platform,
    now: options.now,
  });
  return verdictOf(run, config.settings.failOnWarnings).exitCode;
}

async function runCli(options: MainOptions): Promise<number> {
  const registries = options.registries ?? createBuiltinRegistries();
  const parsed = parseFlags(options.argv);
  if (!parsed.ok) return reportProblems(parsed.problems, options);
  const action = parsed.value;
  if (action.kind === CliActionKind.help) {
    options.stdout.write(USAGE_TEXT);
    return OK_EXIT_CODE;
  }
  if (action.kind === CliActionKind.version) {
    const toolVersion = options.toolVersion ?? packageVersion();
    options.stdout.write(`${toolVersion}\n`);
    return OK_EXIT_CODE;
  }
  const resolved = await loadAndResolve(options, action, registries);
  if (!resolved.ok) return reportProblems(resolved.problems, options);
  return executeRun(options, resolved.value, registries);
}

export async function main(options: MainOptions): Promise<number> {
  try {
    return await runCli(options);
  } catch (error) {
    writeInternalError(error, options);
    return INTERNAL_ERROR_EXIT_CODE;
  }
}
