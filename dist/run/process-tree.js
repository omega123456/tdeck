import { spawn } from 'node:child_process';
import process from 'node:process';
export const TERMINATION_GRACE_MS = 5_000;
const WINDOWS = 'win32';
const TASKKILL = 'taskkill';
function signalGroup(pid, signal) {
    try {
        process.kill(-pid, signal);
    }
    catch {
        return;
    }
}
export const posixTreeSignals = {
    terminate: (pid) => signalGroup(pid, 'SIGTERM'),
    kill: (pid) => signalGroup(pid, 'SIGKILL'),
};
const runDetached = (command, args) => {
    const child = spawn(command, args, {
        stdio: 'ignore',
        windowsHide: true,
        detached: true,
    });
    child.on('error', () => undefined);
    child.unref();
};
const runArgv = (run, argv) => {
    const [command, ...args] = argv;
    run(command, args);
};
export const containerTreeSignals = (host, commands, run = runDetached) => ({
    terminate: (pid) => {
        if (commands.terminate === null) {
            host.terminate(pid);
            return;
        }
        runArgv(run, commands.terminate);
    },
    kill: (pid) => {
        if (commands.kill !== null)
            runArgv(run, commands.kill);
        host.kill(pid);
    },
});
export const windowsTreeSignals = (run = runDetached) => ({
    terminate: (pid) => run(TASKKILL, ['/pid', String(pid), '/T']),
    kill: (pid) => run(TASKKILL, ['/pid', String(pid), '/T', '/F']),
});
export const treeSignalsFor = (platform) => platform === WINDOWS ? windowsTreeSignals() : posixTreeSignals;
export const spawnsDetached = (platform) => platform !== WINDOWS;
export class ProcessTree {
    #pid;
    #options;
    #killTimer = null;
    constructor(pid, options) {
        this.#pid = pid;
        this.#options = options;
    }
    terminate() {
        if (this.#killTimer !== null)
            return;
        this.#options.signals.terminate(this.#pid);
        this.#killTimer = setTimeout(() => this.kill(), this.#options.graceMs);
        this.#killTimer.unref();
    }
    kill() {
        this.settle();
        this.#options.signals.kill(this.#pid);
    }
    settle() {
        if (this.#killTimer === null)
            return;
        clearTimeout(this.#killTimer);
    }
}
export class LiveProcesses {
    #trees = new Set();
    add(tree) {
        this.#trees.add(tree);
    }
    remove(tree) {
        this.#trees.delete(tree);
    }
    forceKillAll() {
        this.#trees.forEach((tree) => tree.kill());
    }
    get size() {
        return this.#trees.size;
    }
}
