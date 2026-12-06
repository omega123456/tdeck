import type { PluginRegistrars } from './contracts.ts';
export declare class PluginLoadError extends Error {
    constructor(message: string);
}
export interface PluginRequest {
    readonly specifier: string;
    readonly configDir: string;
    readonly registrars: PluginRegistrars;
}
export declare function pluginFile(specifier: string, configDir: string): string;
export declare function loadPlugin(request: PluginRequest): Promise<void>;
