import path from 'node:path';
import { is, picklist } from 'valibot';
import { isFile } from '../files.ts';
import { emptyCounts } from '../model/counts.ts';
import {
  coverageAgainst,
  coverageFailed,
  coverageNoReport,
  coverageNotConfigured,
  coverageSkipped,
  type CoverageEvaluation,
} from '../model/coverage.ts';
import { failureIn, type Failure } from '../model/failure.ts';
import { phaseReading, type ProgressReading } from '../model/progress.ts';
import {
  ExecutionKind,
  SuiteTermination,
  type SuiteResult,
  type TimeInterval,
} from '../model/run.ts';
import {
  coverageReportMissing,
  warningInFile,
  type Warning,
} from '../model/warning.ts';
import type {
  FileOutput,
  HostPathMapper,
  ResultReport,
} from '../plugins/contracts.ts';
import {
  CoverageSetupKind,
  StepRole,
  type MeasuredCoverageSetup,
  type ResolvedSuite,
  type SuiteStep,
} from '../config/resolved.ts';
import { PathMap } from '../containers/path-map.ts';
import type { ContainerSessions } from '../containers/sessions.ts';
import { COMMAND_NOT_FOUND_EXIT_CODE, runProcess } from './process.ts';
import type { LiveProcesses, TreeOptions } from './process-tree.ts';
import { isSetupError, launchFor } from './step-launch.ts';
import { expandReportPath, prepareReportFiles } from './report-files.ts';
import { SuiteLog } from './suite-log.ts';

const TerminationSchema = picklist(Object.values(SuiteTermination));

export interface ExecutionContext {
  readonly projectRoot: string;
  readonly signal: AbortSignal;
  readonly processes: LiveProcesses;
  readonly tree: TreeOptions;
  readonly platform: NodeJS.Platform;
  readonly containers: ContainerSessions;
  now(): Date;
  onReading(reading: ProgressReading): void;
}

interface SuiteRun {
  readonly suite: ResolvedSuite;
  readonly context: ExecutionContext;
  readonly log: SuiteLog;
}

class StepChain {
  readonly exitCode: number;
  readonly mainFailed: boolean;

  constructor(exitCode: number, mainFailed: boolean) {
    this.exitCode = exitCode;
    this.mainFailed = mainFailed;
  }

  static start(): StepChain {
    return new StepChain(0, false);
  }

  allows(step: SuiteStep): boolean {
    if (this.exitCode === 0) return true;
    return this.mainFailed && step.runsAfterMainFailure;
  }

  after(step: SuiteStep, exitCode: number): StepChain {
    if (this.exitCode !== 0) return this;
    const mainFailed = step.role === StepRole.main && exitCode !== 0;
    return new StepChain(exitCode, mainFailed);
  }
}

async function runStep(step: SuiteStep, run: SuiteRun): Promise<number> {
  run.context.onReading(phaseReading(step.phase));
  try {
    const launch = await launchFor(step, {
      suiteKey: run.suite.key,
      projectRoot: run.context.projectRoot,
      tree: run.context.tree,
      containers: run.context.containers,
    });
    return await runProcess(launch.process, {
      ...run.context,
      tree: launch.tree,
      log: run.log,
      progress: run.suite.progress,
    });
  } catch (error) {
    if (!isSetupError(error)) throw error;
    run.log.writeLine(error.message);
    return COMMAND_NOT_FOUND_EXIT_CODE;
  }
}

const isAfterStep = (step: SuiteStep): boolean => step.role === StepRole.after;

async function runMainSteps(run: SuiteRun): Promise<number> {
  let chain = StepChain.start();
  for (const step of run.suite.steps.filter((step) => !isAfterStep(step))) {
    if (run.context.signal.aborted) break;
    if (!chain.allows(step)) continue;
    chain = chain.after(step, await runStep(step, run));
  }
  return chain.exitCode;
}

const NEVER_ABORTED = new AbortController().signal;

async function runAfterSteps(run: SuiteRun): Promise<number> {
  const cleanupRun = {
    ...run,
    context: { ...run.context, signal: NEVER_ABORTED },
  };
  let firstFailure = 0;
  for (const step of run.suite.steps.filter(isAfterStep)) {
    const exitCode = await runStep(step, cleanupRun);
    if (firstFailure === 0) firstFailure = exitCode;
  }
  return firstFailure;
}

async function runSteps(run: SuiteRun): Promise<number> {
  const mainExitCode = await runMainSteps(run);
  const afterExitCode = await runAfterSteps(run);
  return mainExitCode === 0 ? afterExitCode : mainExitCode;
}

const terminationOf = (signal: AbortSignal): SuiteTermination | null => {
  if (!signal.aborted) return null;
  const reason: unknown = signal.reason;
  return is(TerminationSchema, reason) ? reason : SuiteTermination.interrupted;
};

const EMPTY_REPORT: ResultReport = {
  counts: emptyCounts(),
  failures: [],
  outputs: [],
};

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

interface ReportingRun extends SuiteRun {
  readonly toHost: HostPathMapper;
}

async function readResults(run: ReportingRun): Promise<ResultReport> {
  const results = run.suite.results;
  try {
    return await results.adapter.read({
      files: await expandReportPath(results.path),
      cwd: run.suite.cwd,
      projectRoot: run.context.projectRoot,
      failureLocation: run.suite.failureLocation,
      toHost: run.toHost,
    });
  } catch (error) {
    run.log.writeLine(
      `tdeck: could not read the ${results.adapter.name} report: ${errorText(error)}`,
    );
    return EMPTY_REPORT;
  }
}

interface CoverageOutcome {
  readonly coverage: CoverageEvaluation;
  readonly warnings: readonly Warning[];
}

async function readCoverage(run: ReportingRun, setup: MeasuredCoverageSetup) {
  if (!isFile(setup.path)) return null;
  try {
    return await setup.adapter.read({
      file: setup.path,
      cwd: run.suite.cwd,
      projectRoot: run.context.projectRoot,
      toHost: run.toHost,
    });
  } catch (error) {
    run.log.writeLine(
      `tdeck: could not read the ${setup.adapter.name} report: ${errorText(error)}`,
    );
    return null;
  }
}

async function measuredCoverage(
  run: ReportingRun,
  setup: MeasuredCoverageSetup,
): Promise<CoverageOutcome> {
  const summary = await readCoverage(run, setup);
  if (summary !== null) {
    return {
      coverage: coverageAgainst({ gates: setup.gates, summary: summary }),
      warnings: [],
    };
  }
  const missing = coverageReportMissing({
    suite: run.suite.name,
    expectedPath: path.relative(run.context.projectRoot, setup.path),
  });
  return { coverage: coverageNoReport, warnings: [missing] };
}

const UNMEASURED_COVERAGE = {
  [CoverageSetupKind.notConfigured]: coverageNotConfigured,
  [CoverageSetupKind.skipped]: coverageSkipped,
};

async function coverageOf(
  run: ReportingRun,
  termination: SuiteTermination | null,
): Promise<CoverageOutcome> {
  const setup = run.suite.coverage;
  if (setup.kind !== CoverageSetupKind.measure) {
    return { coverage: UNMEASURED_COVERAGE[setup.kind], warnings: [] };
  }
  if (termination !== null) return { coverage: coverageSkipped, warnings: [] };
  return measuredCoverage(run, setup);
}

function detectWarnings(
  run: SuiteRun,
  outputs: readonly FileOutput[],
): Warning[] {
  return run.suite.warnings.flatMap((rule) => {
    try {
      return rule.detector
        .detect({ outputs: outputs, options: rule.options })
        .map((fileWarning) =>
          warningInFile(
            { label: rule.label, suite: run.suite.name },
            fileWarning,
          ),
        );
    } catch (error) {
      run.log.writeLine(
        `tdeck: warning detector ${rule.detector.name} failed: ${errorText(error)}`,
      );
      return [];
    }
  });
}

interface FailureFacts {
  readonly exitCode: number;
  readonly coverage: CoverageEvaluation;
  readonly reported: readonly Failure[];
}

const COVERAGE_BELOW_GATE = 'coverage below gate';

function syntheticTest(facts: FailureFacts): string | null {
  if (facts.reported.length > 0) return null;
  if (coverageFailed(facts.coverage)) return COVERAGE_BELOW_GATE;
  if (facts.exitCode !== 0) return `exited with code ${facts.exitCode}`;
  return null;
}

function syntheticFailures(run: SuiteRun, facts: FailureFacts): Failure[] {
  const test = syntheticTest(facts);
  if (test === null) return [];
  const logPath = path.relative(run.context.projectRoot, run.suite.logPath);
  return [
    failureIn(run.suite.name, {
      location: null,
      test: test,
      message: [`full output in ${logPath}`],
    }),
  ];
}

interface Execution {
  readonly exitCode: number;
  readonly interval: TimeInterval;
  readonly termination: SuiteTermination | null;
}

async function resultOf(
  run: ReportingRun,
  execution: Execution,
): Promise<SuiteResult> {
  const report = await readResults(run);
  const coverage = await coverageOf(run, execution.termination);
  const reported = report.failures.map((failure) =>
    failureIn(run.suite.name, failure),
  );
  const facts = {
    exitCode: execution.exitCode,
    coverage: coverage.coverage,
    reported: reported,
  };
  const terminated = execution.termination !== null;
  return {
    counts: report.counts,
    failures: terminated
      ? reported
      : [...reported, ...syntheticFailures(run, facts)],
    warnings: [...detectWarnings(run, report.outputs), ...coverage.warnings],
    coverage: coverage.coverage,
    execution: {
      kind: ExecutionKind.ran,
      exitCode: execution.exitCode,
      interval: execution.interval,
      logPath: run.suite.logPath,
      termination: execution.termination,
    },
  };
}

const IDENTITY_PATHS = PathMap.identity();

async function hostPathMapper(run: SuiteRun): Promise<HostPathMapper> {
  const container = run.suite.container;
  if (container === null) return IDENTITY_PATHS.toHost;
  try {
    const prepared = await run.context.containers.prepare(container);
    return prepared.paths.toHost;
  } catch {
    return IDENTITY_PATHS.toHost;
  }
}

export async function executeSuite(
  suite: ResolvedSuite,
  context: ExecutionContext,
): Promise<SuiteResult> {
  await prepareReportFiles(suite.reportFiles);
  const run = {
    suite: suite,
    context: context,
    log: SuiteLog.open(suite.logPath),
  };
  const start = context.now();
  const exitCode = await runSteps(run);
  const execution = {
    exitCode: exitCode,
    interval: { start: start, end: context.now() },
    termination: terminationOf(context.signal),
  };
  const result = await resultOf(
    { ...run, toHost: await hostPathMapper(run) },
    execution,
  );
  await run.log.close();
  return result;
}
