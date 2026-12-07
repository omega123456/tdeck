import { type BaseIssue, type GenericSchema, type InferOutput } from 'valibot';
import { type Outcome, type PathSegment, type SourceLines } from './problems.ts';
type Issue = BaseIssue<unknown>;
export declare const issueMessage: (issue: Issue) => string;
export interface IssueSite {
    readonly source: SourceLines;
    readonly prefix: readonly PathSegment[];
    readonly knownKeys?: readonly string[];
}
export declare function validateAgainst<TSchema extends GenericSchema>(schema: TSchema, input: unknown, site: IssueSite): Outcome<InferOutput<TSchema>>;
export {};
