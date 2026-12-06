import path from 'node:path';
import type { ReporterDefinition } from '../plugins/contracts.ts';
import type { Registries, Registry } from '../plugins/registry.ts';
import type { LoadedConfig } from './load.ts';
import {
  allSucceeded,
  failed,
  problemsOf,
  succeeded,
  unknownName,
  usageProblem,
  type NameCatalogue,
  type Outcome,
  type Problem,
  type ProblemDetails,
} from './problems.ts';
import type {
  CliOverrides,
  ReporterSelection,
  RunSettings,
} from './resolved.ts';
import { AUTO_REPORTER, type Config } from './schema.ts';

export const REPORTER_VARIABLE = 'TDECK_REPORTER';

export const Flag = {
  concurrency: '--concurrency',
  bail: '--bail',
  noBail: '--no-bail',
  bailAfter: '--bail-after',
  reporter: '--reporter',
  suite: '--suite',
  tag: '--tag',
  excludeTag: '--exclude-tag',
} as const;

const isPositiveWholeNumber = (value: number): boolean =>
  Number.isInteger(value) && value >= 1;

function countFlagProblems(flag: string, value: number | null): Problem[] {
  if (value === null) return [];
  if (isPositiveWholeNumber(value)) return [];
  return [
    usageProblem({
      flag: flag,
      message: `expected a whole number of at least 1, got ${value}`,
    }),
  ];
}

function bailConflictProblems(overrides: CliOverrides): Problem[] {
  if (overrides.bail === null) return [];
  if (overrides.bailAfter === null) return [];
  const bailFlag = overrides.bail ? Flag.bail : Flag.noBail;
  return [
    usageProblem({
      flag: Flag.bailAfter,
      message: `${bailFlag} and ${Flag.bailAfter} cannot be used together`,
    }),
  ];
}

export const overrideProblems = (overrides: CliOverrides): Problem[] => [
  ...countFlagProblems(Flag.concurrency, overrides.concurrency),
  ...countFlagProblems(Flag.bailAfter, overrides.bailAfter),
  ...bailConflictProblems(overrides),
];

function bailSetting(
  configured: boolean | number,
  overrides: CliOverrides,
): boolean | number {
  if (overrides.bailAfter !== null) return overrides.bailAfter;
  if (overrides.bail !== null) return overrides.bail;
  return configured;
}

function bailThreshold(bail: boolean | number): number | null {
  if (bail === false) return null;
  if (bail === true) return 1;
  return bail;
}

export interface SettingsSource {
  readonly config: Config;
  readonly loaded: LoadedConfig;
  readonly overrides: CliOverrides;
}

export const runSettingsFor = ({
  config,
  loaded,
  overrides,
}: SettingsSource): RunSettings => ({
  title: config.title ?? path.basename(loaded.dir),
  configFile: loaded.file,
  projectRoot: loaded.dir,
  outputDir: path.resolve(loaded.dir, config.outputDir),
  concurrency: overrides.concurrency ?? config.concurrency,
  bail: bailThreshold(bailSetting(config.bail, overrides)),
  bailMode: config.bailMode,
  failOnWarnings: config.failOnWarnings,
  coverage: overrides.coverage,
});

interface ReporterChoice {
  readonly name: string;
  problemAt(details: ProblemDetails): Problem;
}

export interface ReporterRequest extends SettingsSource {
  readonly registries: Registries;
  readonly reporterVariable: string | null;
}

function terminalChoice(request: ReporterRequest): ReporterChoice {
  const flagValue = request.overrides.reporter;
  if (flagValue !== null) {
    return {
      name: flagValue,
      problemAt: (details) => usageProblem({ ...details, flag: Flag.reporter }),
    };
  }
  const variableValue = request.reporterVariable;
  if (variableValue !== null) {
    return {
      name: variableValue,
      problemAt: (details) =>
        usageProblem({ ...details, flag: REPORTER_VARIABLE }),
    };
  }
  return {
    name: request.config.reporter,
    problemAt: (details) =>
      request.loaded.source.problemAt({ ...details, path: ['reporter'] }),
  };
}

const terminalReporterCatalogue = (
  reporters: Registry<ReporterDefinition>,
): NameCatalogue => ({
  kind: reporters.kind,
  names: () => [
    AUTO_REPORTER,
    ...reporters
      .values()
      .filter((definition) => definition.terminal !== false)
      .map((definition) => definition.name),
  ],
});

function terminalReporterFor(request: ReporterRequest): Outcome<string> {
  const choice = terminalChoice(request);
  const reporters = request.registries.reporters;
  if (choice.name === AUTO_REPORTER) return succeeded(choice.name);
  const definition = reporters.get(choice.name);
  if (definition === undefined) {
    const candidates = terminalReporterCatalogue(reporters);
    return failed([choice.problemAt(unknownName(candidates, choice.name))]);
  }
  if (definition.terminal === false) {
    return failed([
      choice.problemAt({
        message: `reporter "${choice.name}" cannot be used as a terminal reporter`,
      }),
    ]);
  }
  return succeeded(choice.name);
}

function extraReporterFor(
  request: ReporterRequest,
  index: number,
): Outcome<string> {
  const name = request.config.reporters[index];
  const reporters = request.registries.reporters;
  if (reporters.has(name)) return succeeded(name);
  return failed([
    request.loaded.source.problemAt({
      ...unknownName(reporters, name),
      path: ['reporters', index],
    }),
  ]);
}

export function reporterSelectionFor(
  request: ReporterRequest,
): Outcome<ReporterSelection> {
  const terminal = terminalReporterFor(request);
  const extras = allSucceeded(
    [...request.config.reporters.keys()].map((index) =>
      extraReporterFor(request, index),
    ),
  );
  if (!terminal.ok) {
    return failed([...terminal.problems, ...problemsOf(extras)]);
  }
  if (!extras.ok) return extras;
  return succeeded({ terminal: terminal.value, extras: extras.value });
}
