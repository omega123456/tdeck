import { type ContainerMount } from '../../plugins/container-contracts.ts';
export declare const DOCKER_EXEC_RUNTIME = "docker-exec";
interface InspectedMounts {
    readonly mounts: readonly ContainerMount[];
    readonly shadowed: readonly string[];
}
export declare function inspectedMountsFrom(inspectJson: string): InspectedMounts;
export declare const dockerExecRuntime: import("../../plugins/container-contracts.ts").ContainerRuntime;
export {};
