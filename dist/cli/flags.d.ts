import { type Outcome } from '../config/problems.ts';
import type { CliOverrides } from '../config/resolved.ts';
export declare const CliActionKind: {
    readonly help: "help";
    readonly version: "version";
    readonly run: "run";
};
export interface RunAction {
    readonly kind: typeof CliActionKind.run;
    readonly configPath: string | null;
    readonly overrides: CliOverrides;
}
export type CliAction = {
    readonly kind: typeof CliActionKind.help;
} | {
    readonly kind: typeof CliActionKind.version;
} | RunAction;
export declare const USAGE_TEXT: string;
export declare function parseFlags(argv: readonly string[]): Outcome<CliAction>;
