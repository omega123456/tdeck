import type { ResolvedContainer, RunSettings } from '../config/resolved.ts';
import { type CommandCapture, type ContainerTarget, type HostUser } from '../plugins/container-contracts.ts';
import { PathMap } from './path-map.ts';
export interface PreparedContainer {
    readonly container: ResolvedContainer;
    readonly target: ContainerTarget;
    readonly paths: PathMap;
}
export interface ContainerSessionSettings {
    readonly projectRoot: string;
    readonly outputDir: string;
    readonly reportersDir: string;
    readonly hostUser: HostUser | null;
    readonly capture: CommandCapture;
}
export declare class ContainerSessions {
    #private;
    constructor(settings: ContainerSessionSettings);
    prepare(container: ResolvedContainer): Promise<PreparedContainer>;
}
export type RunLocations = Pick<RunSettings, 'projectRoot' | 'outputDir'>;
export declare const containerSessionsFor: (locations: RunLocations) => ContainerSessions;
