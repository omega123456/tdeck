import { type Problem } from '../../config/problems.ts';
import { Charset, type OutputStream } from '../../plugins/contracts.ts';
import { type StyledLine } from './format.ts';
import { type GlyphSet } from './glyphs.ts';
export declare const CONFIG_ERROR_EXIT_CODE = 2;
export interface ConfigErrorRenderOptions {
    readonly cwd: string;
    readonly glyphs: GlyphSet;
}
export interface PresentConfigErrorsOptions {
    readonly problems: readonly Problem[];
    readonly cwd: string;
    readonly stdout: OutputStream;
    readonly stderr: OutputStream;
    readonly env: Readonly<Record<string, string | undefined>>;
    readonly platform?: NodeJS.Platform;
    readonly charset?: Charset;
}
export declare function problemDetailText(problem: Problem): string;
export declare function renderConfigErrors(problems: readonly Problem[], options: ConfigErrorRenderOptions): StyledLine[];
export declare const escapeGitHubProperty: (value: string) => string;
export declare const escapeGitHubData: (value: string) => string;
export declare function presentConfigErrors(options: PresentConfigErrorsOptions): void;
