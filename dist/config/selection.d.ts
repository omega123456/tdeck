import type { ScopeInfo, SelectionFilters } from '../model/run.ts';
import { type Outcome } from './problems.ts';
export interface SelectableSuite {
    readonly key: string;
    readonly tags: readonly string[];
}
export interface Selection {
    readonly keys: ReadonlySet<string>;
    readonly scope: ScopeInfo;
}
export declare function selectSuites(suites: readonly SelectableSuite[], filters: SelectionFilters): Outcome<Selection>;
