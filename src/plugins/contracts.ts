import {
  parse,
  strictObject,
  type GenericSchema,
  type InferOutput,
} from 'valibot';
import type { ProgressConfig } from '../config/schema.ts';
import type { ContainerRuntime } from './container-contracts.ts';
import type { Counts } from '../model/counts.ts';
import type { CoverageSummary } from '../model/coverage.ts';
import type { TestFailure } from '../model/failure.ts';
import type { ProgressReading } from '../model/progress.ts';
import type {
  RunResult,
  ScopeInfo,
  SuiteIdentity,
  SuiteResult,
} from '../model/run.ts';
import type { FileWarning } from '../model/warning.ts';

export type Awaitable<T> = T | Promise<T>;

export type OptionsSchema = GenericSchema;

export type Environment = Readonly<Record<string, string>>;

export const NO_OPTIONS = strictObject({});

export const REGEX_DETECTOR = 'regex';

export const CommandKind = {
  argv: 'argv',
  shell: 'shell',
  packageBinary: 'package-binary',
} as const;

export interface ArgvCommand {
  readonly kind: typeof CommandKind.argv;
  readonly argv: readonly string[];
}

export interface ShellCommand {
  readonly kind: typeof CommandKind.shell;
  readonly line: string;
}

export interface PackageBinary {
  readonly packageName: string;
  readonly binary: string;
  readonly args: readonly string[];
}

export interface PackageBinaryCommand extends PackageBinary {
  readonly kind: typeof CommandKind.packageBinary;
}

export type PresetCommand = ArgvCommand | PackageBinaryCommand;

export type StepCommand = PresetCommand | ShellCommand;

export const argvCommand = (argv: readonly string[]): ArgvCommand => ({
  kind: CommandKind.argv,
  argv: argv,
});

export const shellCommand = (line: string): ShellCommand => ({
  kind: CommandKind.shell,
  line: line,
});

export const packageBinaryCommand = (
  binary: PackageBinary,
): PackageBinaryCommand => ({
  kind: CommandKind.packageBinary,
  packageName: binary.packageName,
  binary: binary.binary,
  args: binary.args,
});

export interface FileOutput {
  readonly file: string;
  readonly output: string;
}

export type HostPathMapper = (file: string) => string;

export interface ResultAdapterContext {
  readonly files: readonly string[];
  readonly cwd: string;
  readonly projectRoot: string;
  readonly failureLocation: RegExp | null;
  readonly toHost: HostPathMapper;
}

export interface ResultReport {
  readonly counts: Counts;
  readonly failures: readonly TestFailure[];
  readonly outputs: readonly FileOutput[];
}

export interface ResultAdapter {
  readonly name: string;
  read(context: ResultAdapterContext): Awaitable<ResultReport>;
}

export interface CoverageAdapterContext {
  readonly file: string;
  readonly cwd: string;
  readonly projectRoot: string;
  readonly toHost: HostPathMapper;
}

export interface CoverageAdapter {
  readonly name: string;
  readonly metrics: readonly string[];
  read(context: CoverageAdapterContext): Awaitable<CoverageSummary | null>;
}

export interface PresetContext<TOptions = unknown> {
  readonly suiteKey: string;
  readonly cwd: string;
  readonly outputDir: string;
  readonly projectRoot: string;
  readonly coverage: boolean;
  readonly options: TOptions;
}

export interface ReportLocation {
  readonly format: string;
  readonly path: string;
}

export interface PresetDefaults {
  readonly runner: string;
  readonly results: ReportLocation | null;
  readonly coverage: ReportLocation | null;
  readonly progress: ProgressConfig;
  readonly failureLocation: string | null;
}

export interface PresetStep {
  readonly command: PresetCommand;
  readonly phase: string;
}

export interface PresetPostStep extends PresetStep {
  readonly runsAfterMainFailure: boolean;
}

export interface PresetResolution {
  readonly command: PresetCommand;
  readonly phase: string;
  readonly reportOptions: readonly string[];
  readonly passthroughArgs: readonly string[];
  readonly env: Environment;
  readonly preSteps: readonly PresetStep[];
  readonly postSteps: readonly PresetPostStep[];
  readonly defaults: PresetDefaults;
}

interface PresetTraits<TSchema extends OptionsSchema> {
  readonly name: string;
  readonly optionsSchema: TSchema;
  readonly commandOverridable: boolean;
  readonly injectsReportArguments: boolean;
}

export interface Preset extends PresetTraits<OptionsSchema> {
  resolve(context: PresetContext): PresetResolution;
}

export interface PresetDefinition<
  TSchema extends OptionsSchema,
> extends PresetTraits<TSchema> {
  resolve(context: PresetContext<InferOutput<TSchema>>): PresetResolution;
}

export const definePreset = <TSchema extends OptionsSchema>(
  definition: PresetDefinition<TSchema>,
): Preset => ({
  name: definition.name,
  optionsSchema: definition.optionsSchema,
  commandOverridable: definition.commandOverridable,
  injectsReportArguments: definition.injectsReportArguments,
  resolve: (context) =>
    definition.resolve({
      ...context,
      options: parse(definition.optionsSchema, context.options),
    }),
});

export interface DetectorContext<TOptions = unknown> {
  readonly outputs: readonly FileOutput[];
  readonly options: TOptions;
}

interface DetectorTraits<TSchema extends OptionsSchema> {
  readonly name: string;
  readonly optionsSchema: TSchema;
  readonly defaultLabel: string;
}

export interface WarningDetector extends DetectorTraits<OptionsSchema> {
  detect(context: DetectorContext): readonly FileWarning[];
}

export interface DetectorDefinition<
  TSchema extends OptionsSchema,
> extends DetectorTraits<TSchema> {
  detect(
    context: DetectorContext<InferOutput<TSchema>>,
  ): readonly FileWarning[];
}

export const defineDetector = <TSchema extends OptionsSchema>(
  definition: DetectorDefinition<TSchema>,
): WarningDetector => ({
  name: definition.name,
  optionsSchema: definition.optionsSchema,
  defaultLabel: definition.defaultLabel,
  detect: (context) =>
    definition.detect({
      ...context,
      options: parse(definition.optionsSchema, context.options),
    }),
});

export interface OutputStream {
  write(text: string): boolean;
  readonly isTTY?: boolean;
  readonly columns?: number;
  readonly rows?: number;
}

export const Charset = {
  unicode: 'unicode',
  ascii: 'ascii',
} as const;

export type Charset = (typeof Charset)[keyof typeof Charset];

export interface TerminalSize {
  readonly columns: number;
  readonly rows: number;
}

export interface TerminalContext {
  readonly charset: Charset;
  size(): TerminalSize;
}

export interface ReporterContext {
  readonly stdout: OutputStream;
  readonly stderr: OutputStream;
  readonly outputDir: string;
  readonly projectRoot: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly title: string;
  readonly failOnWarnings: boolean;
  readonly toolVersion: string;
  readonly terminal: TerminalContext | null;
}

export interface RunStartedEvent {
  readonly suites: readonly SuiteIdentity[];
  readonly scope: ScopeInfo;
  readonly startedAt: Date;
}

export interface SuiteStartedEvent {
  readonly suite: SuiteIdentity;
  readonly startedAt: Date;
}

export interface SuiteProgressEvent {
  readonly suite: SuiteIdentity;
  readonly reading: ProgressReading;
}

export interface SuiteFinishedEvent {
  readonly suite: SuiteIdentity;
  readonly result: SuiteResult;
}

export const StopReason = {
  bail: 'bail',
  interrupt: 'interrupt',
} as const;

export type StopReason = (typeof StopReason)[keyof typeof StopReason];

export interface RunStoppingEvent {
  readonly reason: StopReason;
  readonly cancelsRunning: boolean;
}

export interface RunFinishedEvent {
  readonly run: RunResult;
}

export interface RunAbortedEvent {
  readonly abortedAt: Date;
}

export interface Reporter {
  runStarted(event: RunStartedEvent): Awaitable<void>;
  suiteStarted(event: SuiteStartedEvent): Awaitable<void>;
  suiteProgress(event: SuiteProgressEvent): Awaitable<void>;
  suiteFinished(event: SuiteFinishedEvent): Awaitable<void>;
  runStopping(event: RunStoppingEvent): Awaitable<void>;
  runFinished(event: RunFinishedEvent): Awaitable<void>;
  runAborted(event: RunAbortedEvent): Awaitable<void>;
}

export interface ReporterDefinition {
  readonly name: string;
  readonly terminal?: boolean;
  create(context: ReporterContext): Reporter;
}

export interface Registrar<TEntry> {
  register(entry: TEntry): void;
}

export interface PluginRegistrars {
  readonly resultAdapters: Registrar<ResultAdapter>;
  readonly coverageAdapters: Registrar<CoverageAdapter>;
  readonly presets: Registrar<Preset>;
  readonly reporters: Registrar<ReporterDefinition>;
  readonly detectors: Registrar<WarningDetector>;
  readonly containerRuntimes: Registrar<ContainerRuntime>;
}

export type Plugin = (registrars: PluginRegistrars) => Awaitable<void>;

export const definePlugin = (plugin: Plugin): Plugin => plugin;
