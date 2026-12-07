import type { ProgressReader } from '../model/progress.ts';
import type { PresetDefaults } from '../plugins/contracts.ts';
import { type Outcome } from './problems.ts';
import type { SuiteSubject } from './suite-subject.ts';
export declare function progressFor(subject: SuiteSubject, defaults: PresetDefaults | null): Outcome<ProgressReader>;
export declare function failureLocationFor(subject: SuiteSubject, defaults: PresetDefaults | null): Outcome<RegExp | null>;
