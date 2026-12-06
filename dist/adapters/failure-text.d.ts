import type { FailureLocation } from '../model/failure.ts';
import { type PathBase } from './report-paths.ts';
export declare const SOURCE_LOCATION: RegExp;
export interface LocationContext extends PathBase {
    readonly failureLocation: RegExp | null;
}
export declare function findLocation(text: string, context: LocationContext): FailureLocation | null;
export declare const textLines: (text: string) => string[];
export declare const messageLines: (text: string) => string[];
