import path from 'node:path';
import {
  argvCommand,
  CommandKind,
  type Environment,
  type PresetDefaults,
  type PresetResolution,
  type StepCommand,
} from '../plugins/contracts.ts';
import { placeReportArguments } from '../presets/arguments.ts';
import {
  failed,
  problemsOf,
  succeeded,
  allSucceeded,
  type Outcome,
} from './problems.ts';
import {
  StepRole,
  type ResolvedContainer,
  type SuiteStep,
} from './resolved.ts';
import type {
  BeforeStepConfig,
  CommandConfig,
  StepPlacementConfig,
} from './schema.ts';
import { stepContainerFor } from './suite-container.ts';
import {
  BasisKind,
  toStepCommand,
  type CommandBasis,
  type SuiteBasis,
} from './suite-basis.ts';
import type { SuiteSubject } from './suite-subject.ts';

export const DEFAULT_PHASE = 'running';
export const AFTER_PHASE = 'cleaning up';

const CURRENT_DIR = '.';
const WORD_SEPARATOR = /\s+/;

export interface PresetPlan {
  readonly kind: typeof BasisKind.preset;
  readonly override: StepCommand | null;
  readonly resolution: PresetResolution;
}

export type SuitePlan = PresetPlan | CommandBasis;

export function planFor(subject: SuiteSubject, basis: SuiteBasis): SuitePlan {
  if (basis.kind === BasisKind.command) return basis;
  const settings = subject.shared.settings;
  const resolution = basis.preset.resolve({
    suiteKey: subject.key,
    cwd: subject.cwd,
    outputDir: settings.outputDir,
    projectRoot: settings.projectRoot,
    coverage: subject.coverageOn,
    options: basis.options,
  });
  return {
    kind: BasisKind.preset,
    override: basis.override,
    resolution: resolution,
  };
}

export const defaultsOf = (plan: SuitePlan): PresetDefaults | null =>
  plan.kind === BasisKind.preset ? plan.resolution.defaults : null;

function withReportArguments(
  command: StepCommand,
  resolution: PresetResolution,
): StepCommand {
  const report = {
    options: resolution.reportOptions,
    passthrough: resolution.passthroughArgs,
  };
  if (command.kind === CommandKind.shell) return command;
  if (command.kind === CommandKind.argv) {
    return argvCommand(placeReportArguments(command.argv, report));
  }
  return { ...command, args: placeReportArguments(command.args, report) };
}

const userEnv = (subject: SuiteSubject): Environment =>
  subject.config.env ?? {};

interface LifecycleStepSpec {
  readonly command: CommandConfig;
  readonly cwd: string;
  readonly container: StepPlacementConfig | undefined;
}

function lifecycleStepSpec(step: BeforeStepConfig): LifecycleStepSpec {
  if (typeof step === 'string') {
    return { command: step, cwd: CURRENT_DIR, container: undefined };
  }
  if (Array.isArray(step)) {
    return { command: step, cwd: CURRENT_DIR, container: undefined };
  }
  return {
    command: step.command,
    cwd: step.cwd ?? CURRENT_DIR,
    container: step.container,
  };
}

interface LifecycleKind {
  readonly key: 'before' | 'after';
  readonly role: StepRole;
  readonly phase: string;
  readonly runsAfterMainFailure: boolean;
}

const BEFORE_STEPS: LifecycleKind = {
  key: 'before',
  role: StepRole.before,
  phase: DEFAULT_PHASE,
  runsAfterMainFailure: false,
};

const AFTER_STEPS: LifecycleKind = {
  key: 'after',
  role: StepRole.after,
  phase: AFTER_PHASE,
  runsAfterMainFailure: true,
};

interface LifecycleEntry {
  readonly kind: LifecycleKind;
  readonly step: BeforeStepConfig;
  readonly index: number;
}

function lifecycleStep(
  subject: SuiteSubject,
  suiteContainer: ResolvedContainer | null,
  entry: LifecycleEntry,
): Outcome<SuiteStep> {
  const spec = lifecycleStepSpec(entry.step);
  const container = stepContainerFor(subject.containerScope, {
    placement: spec.container,
    suiteContainer: suiteContainer,
    path: subject.path([entry.kind.key, entry.index, 'container']),
    catalogue: subject.shared.containers,
  });
  if (!container.ok) return container;
  return succeeded({
    role: entry.kind.role,
    command: toStepCommand(spec.command),
    cwd: subject.resolvePath(spec.cwd),
    env: userEnv(subject),
    phase: entry.kind.phase,
    runsAfterMainFailure: entry.kind.runsAfterMainFailure,
    container: container.value,
  });
}

const lifecycleSteps = (
  subject: SuiteSubject,
  suiteContainer: ResolvedContainer | null,
  kind: LifecycleKind,
): Outcome<SuiteStep[]> =>
  allSucceeded(
    (subject.config[kind.key] ?? []).map((step, index) =>
      lifecycleStep(subject, suiteContainer, {
        kind: kind,
        step: step,
        index: index,
      }),
    ),
  );

interface PresetStepSpec {
  readonly role: StepRole;
  readonly command: StepCommand;
  readonly phase: string;
  readonly runsAfterMainFailure: boolean;
}

interface PresetStepsSetup {
  readonly resolution: PresetResolution;
  readonly container: ResolvedContainer | null;
}

class PresetStepBuilder {
  readonly #cwd: string;
  readonly #env: Environment;
  readonly #container: ResolvedContainer | null;

  constructor(subject: SuiteSubject, planned: PresetStepsSetup) {
    this.#cwd = subject.cwd;
    this.#env = { ...planned.resolution.env, ...userEnv(subject) };
    this.#container = planned.container;
  }

  step(spec: PresetStepSpec): SuiteStep {
    return {
      role: spec.role,
      command: spec.command,
      cwd: this.#cwd,
      env: this.#env,
      phase: spec.phase,
      runsAfterMainFailure: spec.runsAfterMainFailure,
      container: this.#container,
    };
  }
}

function presetSteps(
  subject: SuiteSubject,
  plan: PresetPlan,
  container: ResolvedContainer | null,
): SuiteStep[] {
  const resolution = plan.resolution;
  const builder = new PresetStepBuilder(subject, {
    resolution: resolution,
    container: container,
  });
  const baseCommand = plan.override ?? resolution.command;
  const preSteps = resolution.preSteps.map((step) =>
    builder.step({ ...step, role: StepRole.pre, runsAfterMainFailure: false }),
  );
  const mainStep = builder.step({
    role: StepRole.main,
    command: withReportArguments(baseCommand, resolution),
    phase: resolution.phase,
    runsAfterMainFailure: false,
  });
  const postSteps = resolution.postSteps.map((step) =>
    builder.step({ ...step, role: StepRole.post }),
  );
  return [...preSteps, mainStep, ...postSteps];
}

const commandStep = (
  subject: SuiteSubject,
  plan: CommandBasis,
  container: ResolvedContainer | null,
): SuiteStep => ({
  role: StepRole.main,
  command: plan.command,
  cwd: subject.cwd,
  env: userEnv(subject),
  phase: DEFAULT_PHASE,
  runsAfterMainFailure: false,
  container: container,
});

const mainSteps = (
  subject: SuiteSubject,
  plan: SuitePlan,
  container: ResolvedContainer | null,
): SuiteStep[] =>
  plan.kind === BasisKind.preset
    ? presetSteps(subject, plan, container)
    : [commandStep(subject, plan, container)];

export interface StepsRequest {
  readonly plan: SuitePlan;
  readonly container: ResolvedContainer | null;
}

export function stepsFor(
  subject: SuiteSubject,
  request: StepsRequest,
): Outcome<SuiteStep[]> {
  const before = lifecycleSteps(subject, request.container, BEFORE_STEPS);
  const after = lifecycleSteps(subject, request.container, AFTER_STEPS);
  if (!before.ok) return failed([...before.problems, ...problemsOf(after)]);
  if (!after.ok) return after;
  return succeeded([
    ...before.value,
    ...mainSteps(subject, request.plan, request.container),
    ...after.value,
  ]);
}

function commandName(command: StepCommand): string {
  if (command.kind === CommandKind.packageBinary) return command.binary;
  if (command.kind === CommandKind.argv) return path.basename(command.argv[0]);
  const [firstWord] = command.line.trim().split(WORD_SEPARATOR);
  return path.basename(firstWord);
}

export function runnerLabel(subject: SuiteSubject, plan: SuitePlan): string {
  const configured = subject.config.runner;
  if (configured !== undefined) return configured;
  if (plan.kind === BasisKind.preset) return plan.resolution.defaults.runner;
  return commandName(plan.command);
}
