import { SourceLines, type Outcome } from './problems.ts';
export interface LoadedConfig {
    readonly file: string;
    readonly dir: string;
    readonly data: unknown;
    readonly source: SourceLines;
}
export declare function parseConfig(file: string, text: string): Outcome<LoadedConfig>;
export declare const loadConfig: (file: string) => Outcome<LoadedConfig>;
