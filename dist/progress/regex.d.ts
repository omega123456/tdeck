import { type ProgressReader, type ProgressReading, type ReadLine } from '../model/progress.ts';
export type MatchGroups = Readonly<Record<string, string | undefined>>;
export declare const NEXTEST_COUNTER = "\\(\\s*(?<done>\\d+)/\\s*(?<total>\\d+)\\)";
export declare const COUNT_GROUP = "done";
export declare const TOTAL_GROUP = "total";
export declare const PERCENT_GROUP = "percent";
export declare const FILE_GROUP = "file";
declare abstract class RegexProgressReader implements ProgressReader {
    #private;
    constructor(pattern: RegExp);
    read(line: string): ReadLine;
    protected abstract readingFrom(groups: MatchGroups): ProgressReading | null;
}
export declare class CountRegexReader extends RegexProgressReader {
    protected readingFrom(groups: MatchGroups): ProgressReading | null;
}
export declare class PercentRegexReader extends RegexProgressReader {
    protected readingFrom(groups: MatchGroups): ProgressReading | null;
}
export declare const namedGroupsOf: (pattern: RegExp) => string[];
export {};
