import { type ProgressReading } from '../../model/progress.ts';
import type { SuiteIdentity } from '../../model/run.ts';
export declare const PLAIN_PART_SEPARATOR = ", ";
export declare const plainSuiteLine: (suite: SuiteIdentity, text: string) => string;
export declare const plainProgressLine: (suite: SuiteIdentity, reading: ProgressReading) => string;
export declare class ProgressLineDeduper {
    #private;
    shouldWrite(suiteKey: string, line: string): boolean;
}
