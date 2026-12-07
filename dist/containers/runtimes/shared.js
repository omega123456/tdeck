import { array, minLength, optional, pipe, string } from 'valibot';
import { ContainerSetupError, ContainerSignal, } from "../../plugins/container-contracts.js";
const DEFAULT_ENGINE = ['docker'];
const NO_EXTRA_ARGUMENTS = [];
const ENV_FLAG = '-e';
const SHELL = 'sh';
const SHELL_COMMAND_FLAG = '-c';
const SHIM_NAME = 'tdeck-shim';
const PID_FILE_DIRECTORY = '/tmp';
export const NameOption = pipe(string(), minLength(1));
export const EngineOption = optional(pipe(array(NameOption), minLength(1)), DEFAULT_ENGINE);
export const ExtraArgumentsOption = optional(array(string()), NO_EXTRA_ARGUMENTS);
export const envFlags = (env) => Object.keys(env).flatMap((name) => [ENV_FLAG, name]);
const pidFileOf = (invocation) => `${PID_FILE_DIRECTORY}/${invocation.name}.pid`;
export const pidRecordingArgv = (invocation) => [
    SHELL,
    SHELL_COMMAND_FLAG,
    `echo $$ > ${pidFileOf(invocation)}; exec "$@"`,
    SHIM_NAME,
    ...invocation.argv,
];
export const pidSignalArgv = (invocation, signal) => [
    SHELL,
    SHELL_COMMAND_FLAG,
    `kill -s ${signal} "$(cat ${pidFileOf(invocation)})"`,
];
const NAMED_CONTAINER_SIGNALS = {
    [ContainerSignal.terminate]: (engine, name) => [
        ...engine,
        'kill',
        '--signal',
        ContainerSignal.terminate,
        name,
    ],
    [ContainerSignal.kill]: (engine, name) => [...engine, 'rm', '--force', name],
};
export const namedContainerSignal = (container, signal) => NAMED_CONTAINER_SIGNALS[signal](container.engine, container.name);
export function successfulOutput(captured, description) {
    if (captured.exitCode === 0)
        return captured.stdout;
    const reason = captured.stderr.trim() || `exited with code ${captured.exitCode}`;
    throw new ContainerSetupError(`${description} failed: ${reason}`);
}
