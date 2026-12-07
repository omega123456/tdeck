import { spawn, } from 'node:child_process';
import process from 'node:process';
import { createInterface } from 'node:readline';
import { CommandKind, } from "../plugins/contracts.js";
import { LiveProcesses, ProcessTree, spawnsDetached, } from "./process-tree.js";
export const SIGNALLED_EXIT_CODE = 1;
export const COMMAND_NOT_FOUND_EXIT_CODE = 127;
const SPACE = ' ';
const PROMPT = '$ ';
export const commandText = (command) => command.kind === CommandKind.argv ? command.argv.join(SPACE) : command.line;
const isMarkerOnly = (text, reading) => reading !== null && text.trim().length === 0;
function handleLine(line, context) {
    const read = context.progress.read(line);
    if (read.reading !== null)
        context.onReading(read.reading);
    if (isMarkerOnly(read.text, read.reading))
        return;
    context.log.writeLine(read.text);
}
function followLines(stream, context) {
    const lines = createInterface({ input: stream, crlfDelay: Infinity });
    lines.on('line', (line) => handleLine(line, context));
}
function spawnStep(step, platform) {
    const options = {
        cwd: step.cwd,
        env: { ...process.env, ...step.env },
        detached: spawnsDetached(platform),
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
    };
    if (step.command.kind === CommandKind.shell) {
        return spawn(step.command.line, { ...options, shell: true });
    }
    const [executable, ...args] = step.command.argv;
    return spawn(executable, args, options);
}
function watchAbort(tree, signal) {
    const terminate = () => tree.terminate();
    if (signal.aborted)
        terminate();
    signal.addEventListener('abort', terminate, { once: true });
    return () => signal.removeEventListener('abort', terminate);
}
function awaitExit(child, context) {
    return new Promise((resolve) => {
        child.on('error', (error) => {
            context.log.writeLine(error.message);
            resolve(COMMAND_NOT_FOUND_EXIT_CODE);
        });
        child.on('close', (code) => resolve(code ?? SIGNALLED_EXIT_CODE));
    });
}
export async function runProcess(step, context) {
    context.log.writeLine(`${PROMPT}${commandText(step.command)}`);
    const child = spawnStep(step, context.platform);
    const exited = awaitExit(child, context);
    if (child.pid === undefined)
        return exited;
    const tree = new ProcessTree(child.pid, context.tree);
    context.processes.add(tree);
    const stopWatching = watchAbort(tree, context.signal);
    if (child.stdout !== null)
        followLines(child.stdout, context);
    if (child.stderr !== null)
        followLines(child.stderr, context);
    const exitCode = await exited;
    stopWatching();
    tree.settle();
    context.processes.remove(tree);
    return exitCode;
}
