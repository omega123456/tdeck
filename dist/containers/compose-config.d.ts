import { type ContainerMount } from '../plugins/container-contracts.ts';
export interface ComposeService {
    readonly mounts: readonly ContainerMount[];
    readonly shadowed: readonly string[];
    readonly profiles: readonly string[];
}
export declare function composeServiceFrom(configJson: string, serviceName: string): ComposeService;
