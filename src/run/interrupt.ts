import process from 'node:process';

export const FORCE_QUIT_EXIT_CODE = 130;

export type InterruptListener = () => void;

export interface SignalSource {
  subscribe(listener: InterruptListener): () => void;
}

export type ExitFunction = (code: number) => void;

export const processSignals: SignalSource = {
  subscribe: (listener) => {
    process.on('SIGINT', listener);
    return () => {
      process.off('SIGINT', listener);
    };
  },
};

export interface InterruptWiring {
  readonly source: SignalSource;
  readonly exit: ExitFunction;
}

export interface InterruptTarget {
  isStopping(): boolean;
  interrupt(): void;
  forceQuit(): Promise<void>;
}

async function onInterrupt(
  wiring: InterruptWiring,
  target: InterruptTarget,
): Promise<void> {
  if (!target.isStopping()) {
    target.interrupt();
    return;
  }
  await target.forceQuit();
  wiring.exit(FORCE_QUIT_EXIT_CODE);
}

export const handleInterrupts = (
  wiring: InterruptWiring,
  target: InterruptTarget,
): (() => void) =>
  wiring.source.subscribe(() => {
    void onInterrupt(wiring, target);
  });
