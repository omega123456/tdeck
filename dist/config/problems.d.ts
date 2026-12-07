export declare const LocationKind: {
    readonly source: "source";
    readonly commandLine: "command line";
    readonly directory: "directory";
};
export interface SourceLocation {
    readonly kind: typeof LocationKind.source;
    readonly file: string;
    readonly line: number | null;
}
export interface CommandLineLocation {
    readonly kind: typeof LocationKind.commandLine;
}
export interface DirectoryLocation {
    readonly kind: typeof LocationKind.directory;
    readonly dir: string;
}
export type ProblemLocation = SourceLocation | CommandLineLocation | DirectoryLocation;
export interface Problem {
    readonly location: ProblemLocation;
    readonly path: string;
    readonly message: string;
    readonly suggestion: string | null;
}
export type Outcome<TValue> = {
    readonly ok: true;
    readonly value: TValue;
} | {
    readonly ok: false;
    readonly problems: readonly Problem[];
};
export declare const succeeded: <TValue>(value: TValue) => Outcome<TValue>;
export declare const failed: <TValue>(problems: readonly Problem[]) => Outcome<TValue>;
export type PathSegment = string | number;
export declare const dottedPath: (segments: readonly PathSegment[]) => string;
export interface ProblemDetails {
    readonly message: string;
    readonly suggestion?: string | null;
}
export interface SourceProblemDetails extends ProblemDetails {
    readonly path: readonly PathSegment[];
}
export declare class SourceLines {
    #private;
    readonly file: string;
    constructor(file: string, lines: ReadonlyMap<string, number>);
    lineOf(segments: readonly PathSegment[]): number | null;
    problemAt(details: SourceProblemDetails): Problem;
}
export interface UsageProblemDetails extends ProblemDetails {
    readonly flag: string;
}
export declare const usageProblem: (details: UsageProblemDetails) => Problem;
export interface DirectoryProblemDetails extends ProblemDetails {
    readonly dir: string;
}
export declare const directoryProblem: (details: DirectoryProblemDetails) => Problem;
export declare const inLineOrder: (problems: readonly Problem[]) => Problem[];
export declare const isUsageProblem: (problem: Problem) => boolean;
export declare const editDistance: (left: string, right: string) => number;
export declare function closestMatch(name: string, candidates: readonly string[]): string | null;
export declare function didYouMean(name: string, candidates: readonly string[]): string | null;
export declare const problemsOf: (outcome: Outcome<unknown>) => readonly Problem[];
export declare function allSucceeded<TValue>(outcomes: readonly Outcome<TValue>[]): Outcome<TValue[]>;
export interface NameCatalogue {
    readonly kind: string;
    names(): readonly string[];
}
export declare const unknownName: (catalogue: NameCatalogue, name: string) => ProblemDetails;
