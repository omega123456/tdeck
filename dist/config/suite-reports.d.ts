import type { PresetDefaults } from '../plugins/contracts.ts';
import { type Outcome } from './problems.ts';
import { type CoverageSetup, type ResolvedResults } from './resolved.ts';
import type { SuiteSubject } from './suite-subject.ts';
export declare function resultsFor(subject: SuiteSubject, defaults: PresetDefaults | null): Outcome<ResolvedResults>;
export declare function coverageFor(subject: SuiteSubject, defaults: PresetDefaults | null): Outcome<CoverageSetup>;
