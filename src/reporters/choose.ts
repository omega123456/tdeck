import type { ReporterSelection } from '../config/resolved.ts';
import { AUTO_REPORTER } from '../config/schema.ts';
import type {
  OutputStream,
  Reporter,
  ReporterContext,
  ReporterDefinition,
  TerminalContext,
} from '../plugins/contracts.ts';
import type { Registry } from '../plugins/registry.ts';
import { GITHUB_REPORTER } from './github.ts';
import { JSON_REPORT_REPORTER, jsonReportReporter } from './json-report.ts';
import { LIVE_REPORTER } from './live.ts';
import { PLAIN_REPORTER } from './plain.ts';
import { charsetFor } from './view/glyphs.ts';

const DEFAULT_COLUMNS = 80;
const DEFAULT_ROWS = 24;
const GITHUB_ACTIONS_TRUE = 'true';
const DUMB_TERM = 'dumb';

export interface ChosenExtraReporter {
  readonly name: string;
  readonly reporter: Reporter;
}

export interface ChosenReporters {
  readonly terminalName: string;
  readonly terminal: Reporter;
  readonly extras: readonly ChosenExtraReporter[];
  readonly stderr: OutputStream;
}

export interface AutoDetectInput {
  readonly stdout: OutputStream;
  readonly env: Readonly<Record<string, string | undefined>>;
}

const isSet = (value: string | undefined): boolean =>
  value !== undefined && value.length > 0;

export function autoReporterName({ stdout, env }: AutoDetectInput): string {
  if (env.GITHUB_ACTIONS === GITHUB_ACTIONS_TRUE) return GITHUB_REPORTER;
  if (stdout.isTTY !== true) return PLAIN_REPORTER;
  if (isSet(env.CI)) return PLAIN_REPORTER;
  if (env.TERM === DUMB_TERM) return PLAIN_REPORTER;
  return LIVE_REPORTER;
}

export interface ChooseReportersRequest {
  readonly selection: ReporterSelection;
  readonly registry: Registry<ReporterDefinition>;
  readonly context: Omit<ReporterContext, 'terminal'>;
  readonly platform?: NodeJS.Platform;
}

function terminalContextFor(request: ChooseReportersRequest): TerminalContext {
  return {
    charset: charsetFor(request.context.env, request.platform),
    size: () => ({
      columns: request.context.stdout.columns ?? DEFAULT_COLUMNS,
      rows: request.context.stdout.rows ?? DEFAULT_ROWS,
    }),
  };
}

function lookupReporter(
  registry: Registry<ReporterDefinition>,
  name: string,
): ReporterDefinition {
  const definition = registry.get(name);
  if (definition === undefined) {
    throw new Error(`reporter "${name}" is not registered`);
  }
  return definition;
}

function createJsonExtra(
  registry: Registry<ReporterDefinition>,
  context: ReporterContext,
): ChosenExtraReporter {
  const definition = registry.get(JSON_REPORT_REPORTER) ?? jsonReportReporter;
  return { name: JSON_REPORT_REPORTER, reporter: definition.create(context) };
}

export function chooseReporters(
  request: ChooseReportersRequest,
): ChosenReporters {
  const terminalName =
    request.selection.terminal === AUTO_REPORTER
      ? autoReporterName({
          stdout: request.context.stdout,
          env: request.context.env,
        })
      : request.selection.terminal;
  const terminalDefinition = lookupReporter(request.registry, terminalName);
  const terminalContext: ReporterContext = {
    ...request.context,
    terminal: terminalContextFor(request),
  };
  const extraContext: ReporterContext = { ...request.context, terminal: null };
  const extraNames = request.selection.extras.filter(
    (name) => name !== JSON_REPORT_REPORTER,
  );
  const extras: ChosenExtraReporter[] = [
    ...extraNames.map((name) => ({
      name: name,
      reporter: lookupReporter(request.registry, name).create(extraContext),
    })),
    createJsonExtra(request.registry, extraContext),
  ];
  return {
    terminalName: terminalName,
    terminal: terminalDefinition.create(terminalContext),
    extras: extras,
    stderr: request.context.stderr,
  };
}
