export declare const TERMINATION_GRACE_MS = 5000;
export interface TreeSignals {
    terminate(pid: number): void;
    kill(pid: number): void;
}
export declare const posixTreeSignals: TreeSignals;
export type CommandRunner = (command: string, args: readonly string[]) => void;
export interface ContainerSignalCommands {
    readonly terminate: readonly string[] | null;
    readonly kill: readonly string[] | null;
}
export declare const containerTreeSignals: (host: TreeSignals, commands: ContainerSignalCommands, run?: CommandRunner) => TreeSignals;
export declare const windowsTreeSignals: (run?: CommandRunner) => TreeSignals;
export declare const treeSignalsFor: (platform: NodeJS.Platform) => TreeSignals;
export declare const spawnsDetached: (platform: NodeJS.Platform) => boolean;
export interface TreeOptions {
    readonly signals: TreeSignals;
    readonly graceMs: number;
}
export declare class ProcessTree {
    #private;
    constructor(pid: number, options: TreeOptions);
    terminate(): void;
    kill(): void;
    settle(): void;
}
export declare class LiveProcesses {
    #private;
    add(tree: ProcessTree): void;
    remove(tree: ProcessTree): void;
    forceKillAll(): void;
    get size(): number;
}
