import { type Outcome } from './problems.ts';
export declare const CONFIG_FILE_NAMES: string[];
export declare const CONFIG_FLAG = "--config";
export interface DiscoveryRequest {
    readonly cwd: string;
    readonly explicitPath: string | null;
}
export declare function discoverConfig(request: DiscoveryRequest): Outcome<string>;
