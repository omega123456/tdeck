import {
  argvCommand,
  REGEX_DETECTOR,
  shellCommand,
  type Preset,
  type StepCommand,
} from '../plugins/contracts.ts';
import { validateAgainst } from './issues.ts';
import {
  allSucceeded,
  failed,
  problemsOf,
  succeeded,
  unknownName,
  type Outcome,
  type PathSegment,
  type Problem,
} from './problems.ts';
import type { ResolvedWarningRule } from './resolved.ts';
import type { CommandConfig, WarningRuleConfig } from './schema.ts';
import type { SuiteSubject } from './suite-subject.ts';

export const BasisKind = {
  preset: 'preset',
  command: 'command',
} as const;

export interface PresetBasis {
  readonly kind: typeof BasisKind.preset;
  readonly preset: Preset;
  readonly options: unknown;
  readonly override: StepCommand | null;
}

export interface CommandBasis {
  readonly kind: typeof BasisKind.command;
  readonly command: StepCommand;
}

export type SuiteBasis = PresetBasis | CommandBasis;

const WORD_SEPARATOR = /\s+/;
const ARGUMENT_LIST_SEPARATOR = ', ';

export const toStepCommand = (command: CommandConfig): StepCommand =>
  typeof command === 'string' ? shellCommand(command) : argvCommand(command);

const argumentListHint = (command: string): string => {
  const words = command.trim().split(WORD_SEPARATOR);
  return `write it as an argument list: [${words.join(ARGUMENT_LIST_SEPARATOR)}]`;
};

const needsArgumentList = (
  preset: Preset,
  command: CommandConfig,
): command is string =>
  typeof command === 'string' && preset.injectsReportArguments;

function overrideProblems(subject: SuiteSubject, preset: Preset): Problem[] {
  const command = subject.config.command;
  if (command === undefined) return [];
  if (!preset.commandOverridable) {
    return [
      subject.problem(['command'], {
        message: `preset "${preset.name}" builds its own command, so command cannot be set`,
      }),
    ];
  }
  if (!needsArgumentList(preset, command)) return [];
  return [
    subject.problem(['command'], {
      message: `preset "${preset.name}" adds report arguments, so command must be an argument list`,
      suggestion: argumentListHint(command),
    }),
  ];
}

function presetBasisFor(
  subject: SuiteSubject,
  preset: Preset,
): Outcome<PresetBasis> {
  const options = validateAgainst(
    preset.optionsSchema,
    subject.config.presetOptions ?? {},
    { source: subject.shared.source, prefix: subject.path(['presetOptions']) },
  );
  const commandProblems = overrideProblems(subject, preset);
  const problems = [...problemsOf(options), ...commandProblems];
  if (!options.ok) return failed(problems);
  if (commandProblems.length > 0) return failed(problems);
  const command = subject.config.command;
  return succeeded({
    kind: BasisKind.preset,
    preset: preset,
    options: options.value,
    override: command === undefined ? null : toStepCommand(command),
  });
}

function strayPresetOptionsProblems(subject: SuiteSubject): Problem[] {
  if (subject.config.presetOptions === undefined) return [];
  return [
    subject.problem(['presetOptions'], {
      message: 'presetOptions needs a preset',
    }),
  ];
}

function commandBasisFor(subject: SuiteSubject): Outcome<CommandBasis> {
  const optionProblems = strayPresetOptionsProblems(subject);
  const command = subject.config.command;
  if (command === undefined) {
    return failed([
      ...optionProblems,
      subject.problem(['command'], {
        message: 'missing command; a suite without a preset needs one',
      }),
    ]);
  }
  if (optionProblems.length > 0) return failed(optionProblems);
  return succeeded({
    kind: BasisKind.command,
    command: toStepCommand(command),
  });
}

export function basisFor(subject: SuiteSubject): Outcome<SuiteBasis> {
  const name = subject.config.preset;
  if (name === undefined) return commandBasisFor(subject);
  const preset = subject.registries.presets.get(name);
  if (preset === undefined) {
    return failed([
      subject.problem(
        ['preset'],
        unknownName(subject.registries.presets, name),
      ),
    ]);
  }
  return presetBasisFor(subject, preset);
}

interface DetectorReference {
  readonly name: string;
  readonly label: string | null;
  readonly options: unknown;
  readonly namePath: readonly PathSegment[];
  readonly optionsPath: readonly PathSegment[];
}

const WARNINGS_KEY = 'warnings';

function referenceOf(
  rule: WarningRuleConfig,
  index: number,
): DetectorReference {
  const rulePath = [WARNINGS_KEY, index];
  if ('detector' in rule) {
    return {
      name: rule.detector,
      label: rule.label ?? null,
      options: rule.options ?? {},
      namePath: [...rulePath, 'detector'],
      optionsPath: [...rulePath, 'options'],
    };
  }
  return {
    name: REGEX_DETECTOR,
    label: rule.label,
    options: { pattern: rule.pattern },
    namePath: rulePath,
    optionsPath: rulePath,
  };
}

function warningRuleFor(
  subject: SuiteSubject,
  reference: DetectorReference,
): Outcome<ResolvedWarningRule> {
  const detectors = subject.registries.detectors;
  const detector = detectors.get(reference.name);
  if (detector === undefined) {
    return failed([
      subject.problem(
        reference.namePath,
        unknownName(detectors, reference.name),
      ),
    ]);
  }
  const options = validateAgainst(detector.optionsSchema, reference.options, {
    source: subject.shared.source,
    prefix: subject.path(reference.optionsPath),
  });
  if (!options.ok) return options;
  return succeeded({
    detector: detector,
    label: reference.label ?? detector.defaultLabel,
    options: options.value,
  });
}

export const warningRulesFor = (
  subject: SuiteSubject,
): Outcome<ResolvedWarningRule[]> =>
  allSucceeded(
    (subject.config.warnings ?? []).map((rule, index) =>
      warningRuleFor(subject, referenceOf(rule, index)),
    ),
  );
