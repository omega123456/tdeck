export declare const FORCE_QUIT_EXIT_CODE = 130;
export type InterruptListener = () => void;
export interface SignalSource {
    subscribe(listener: InterruptListener): () => void;
}
export type ExitFunction = (code: number) => void;
export declare const processSignals: SignalSource;
export interface InterruptWiring {
    readonly source: SignalSource;
    readonly exit: ExitFunction;
}
export interface InterruptTarget {
    isStopping(): boolean;
    interrupt(): void;
    forceQuit(): Promise<void>;
}
export declare const handleInterrupts: (wiring: InterruptWiring, target: InterruptTarget) => (() => void);
