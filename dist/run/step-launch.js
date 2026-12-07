import process from 'node:process';
import { containerInvocation, containerRunName, } from "../containers/invocation.js";
import { ContainerSetupError, ContainerSignal, } from "../plugins/container-contracts.js";
import { argvCommand, CommandKind, } from "../plugins/contracts.js";
import { MissingBinaryError, resolvePackageBinary, } from "../presets/node-bin.js";
import { containerTreeSignals, } from "./process-tree.js";
function hostCommand(step) {
    if (step.command.kind !== CommandKind.packageBinary)
        return step.command;
    return resolvePackageBinary(step.command, step.cwd);
}
const hostLaunch = (step, context) => ({
    process: { command: hostCommand(step), cwd: step.cwd, env: step.env },
    tree: context.tree,
});
const signalCommands = (target, invocation) => ({
    terminate: target.signal(invocation, ContainerSignal.terminate),
    kill: target.signal(invocation, ContainerSignal.kill),
});
async function containerLaunch(step, container, context) {
    const prepared = await context.containers.prepare(container);
    const invocation = containerInvocation({
        step: step,
        prepared: prepared,
        hostEnv: process.env,
        name: containerRunName(context.suiteKey),
    });
    const host = prepared.target.command(invocation);
    return {
        process: {
            command: argvCommand(host.argv),
            cwd: context.projectRoot,
            env: host.env,
        },
        tree: {
            ...context.tree,
            signals: containerTreeSignals(context.tree.signals, signalCommands(prepared.target, invocation)),
        },
    };
}
export function launchFor(step, context) {
    if (step.container === null) {
        return Promise.resolve(hostLaunch(step, context));
    }
    return containerLaunch(step, step.container, context);
}
export const isSetupError = (error) => error instanceof MissingBinaryError || error instanceof ContainerSetupError;
