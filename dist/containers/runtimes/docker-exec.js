import { array, looseObject, parse, strictObject, string, } from 'valibot';
import { defineContainerRuntime, } from "../../plugins/container-contracts.js";
import { EngineOption, envFlags, ExtraArgumentsOption, NameOption, pidRecordingArgv, pidSignalArgv, successfulOutput, } from "./shared.js";
export const DOCKER_EXEC_RUNTIME = 'docker-exec';
const BIND_MOUNT = 'bind';
const MOUNTS_FORMAT = '{{json .Mounts}}';
const DockerExecOptions = strictObject({
    container: NameOption,
    execArgs: ExtraArgumentsOption,
    engine: EngineOption,
});
const InspectMountsSchema = array(looseObject({ Type: string(), Source: string(), Destination: string() }));
const isBindMount = (mount) => mount.Type === BIND_MOUNT;
export function inspectedMountsFrom(inspectJson) {
    const entries = parse(InspectMountsSchema, JSON.parse(inspectJson));
    return {
        mounts: entries
            .filter(isBindMount)
            .map((mount) => ({ host: mount.Source, container: mount.Destination })),
        shadowed: entries
            .filter((mount) => !isBindMount(mount))
            .map((mount) => mount.Destination),
    };
}
async function inspectMounts(context) {
    const captured = await context.capture({
        argv: [
            ...context.options.engine,
            'inspect',
            '--format',
            MOUNTS_FORMAT,
            context.options.container,
        ],
        cwd: context.projectRoot,
    });
    return inspectedMountsFrom(successfulOutput(captured, 'docker inspect'));
}
class DockerExecTarget {
    mounts;
    shadowed;
    #options;
    constructor(options, inspected) {
        this.#options = options;
        this.mounts = inspected.mounts;
        this.shadowed = inspected.shadowed;
    }
    command(invocation) {
        return {
            argv: [
                ...this.#options.engine,
                'exec',
                '--workdir',
                invocation.workdir,
                ...envFlags(invocation.env),
                ...this.#options.execArgs,
                this.#options.container,
                ...pidRecordingArgv(invocation),
            ],
            env: invocation.env,
        };
    }
    signal(invocation, signal) {
        return [
            ...this.#options.engine,
            'exec',
            this.#options.container,
            ...pidSignalArgv(invocation, signal),
        ];
    }
}
export const dockerExecRuntime = defineContainerRuntime({
    name: DOCKER_EXEC_RUNTIME,
    optionsSchema: DockerExecOptions,
    prepare: async (context) => new DockerExecTarget(context.options, await inspectMounts(context)),
});
