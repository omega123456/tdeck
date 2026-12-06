import { type Preset, type StepCommand } from '../plugins/contracts.ts';
import { type Outcome } from './problems.ts';
import type { ResolvedWarningRule } from './resolved.ts';
import type { CommandConfig } from './schema.ts';
import type { SuiteSubject } from './suite-subject.ts';
export declare const BasisKind: {
    readonly preset: "preset";
    readonly command: "command";
};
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
export declare const toStepCommand: (command: CommandConfig) => StepCommand;
export declare function basisFor(subject: SuiteSubject): Outcome<SuiteBasis>;
export declare const warningRulesFor: (subject: SuiteSubject) => Outcome<ResolvedWarningRule[]>;
