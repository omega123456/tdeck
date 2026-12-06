import { type PresetDefaults, type PresetResolution, type StepCommand } from '../plugins/contracts.ts';
import { type SuiteStep } from './resolved.ts';
import { BasisKind, type CommandBasis, type SuiteBasis } from './suite-basis.ts';
import type { SuiteSubject } from './suite-subject.ts';
export declare const DEFAULT_PHASE = "running";
export interface PresetPlan {
    readonly kind: typeof BasisKind.preset;
    readonly override: StepCommand | null;
    readonly resolution: PresetResolution;
}
export type SuitePlan = PresetPlan | CommandBasis;
export declare function planFor(subject: SuiteSubject, basis: SuiteBasis): SuitePlan;
export declare const defaultsOf: (plan: SuitePlan) => PresetDefaults | null;
export declare const stepsFor: (subject: SuiteSubject, plan: SuitePlan) => SuiteStep[];
export declare function runnerLabel(subject: SuiteSubject, plan: SuitePlan): string;
