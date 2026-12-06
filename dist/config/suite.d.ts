import { type Outcome } from './problems.ts';
import { type ResolvedSuite } from './resolved.ts';
import type { SuiteSubject } from './suite-subject.ts';
export declare function resolveSuite(subject: SuiteSubject): Outcome<ResolvedSuite>;
