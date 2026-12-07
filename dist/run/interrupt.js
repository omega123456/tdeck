import process from 'node:process';
export const FORCE_QUIT_EXIT_CODE = 130;
export const processSignals = {
    subscribe: (listener) => {
        process.on('SIGINT', listener);
        return () => {
            process.off('SIGINT', listener);
        };
    },
};
async function onInterrupt(wiring, target) {
    if (!target.isStopping()) {
        target.interrupt();
        return;
    }
    await target.forceQuit();
    wiring.exit(FORCE_QUIT_EXIT_CODE);
}
export const handleInterrupts = (wiring, target) => wiring.source.subscribe(() => {
    void onInterrupt(wiring, target);
});
