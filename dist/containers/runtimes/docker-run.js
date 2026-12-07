import { optional, pipe, regex, strictObject } from 'valibot';
import { defineContainerRuntime, } from "../../plugins/container-contracts.js";
import { EngineOption, envFlags, ExtraArgumentsOption, NameOption, namedContainerSignal, } from "./shared.js";
export const DOCKER_RUN_RUNTIME = 'docker';
const DEFAULT_MOUNT_POINT = '/workspace';
const HOST_USER = 'host';
const IMAGE_USER = 'image';
const ABSOLUTE_CONTAINER_PATH = /^\//;
const DockerRunOptions = strictObject({
    image: NameOption,
    mountAt: optional(pipe(NameOption, regex(ABSOLUTE_CONTAINER_PATH)), DEFAULT_MOUNT_POINT),
    user: optional(NameOption, HOST_USER),
    runArgs: ExtraArgumentsOption,
    engine: EngineOption,
});
const hostUserFlags = (hostUser) => hostUser === null ? [] : ['--user', `${hostUser.uid}:${hostUser.gid}`];
const USER_FLAGS = {
    [HOST_USER]: hostUserFlags,
    [IMAGE_USER]: () => [],
};
function userFlags(user, hostUser) {
    const named = USER_FLAGS[user];
    if (named !== undefined)
        return named(hostUser);
    return ['--user', user];
}
class DockerRunTarget {
    mounts;
    shadowed = [];
    #setup;
    constructor(setup) {
        this.#setup = setup;
        this.mounts = [
            { host: setup.projectRoot, container: setup.options.mountAt },
        ];
    }
    command(invocation) {
        const { options, projectRoot, hostUser } = this.#setup;
        return {
            argv: [
                ...options.engine,
                'run',
                '--rm',
                '--name',
                invocation.name,
                '--volume',
                `${projectRoot}:${options.mountAt}`,
                '--workdir',
                invocation.workdir,
                ...userFlags(options.user, hostUser),
                ...envFlags(invocation.env),
                ...options.runArgs,
                options.image,
                ...invocation.argv,
            ],
            env: invocation.env,
        };
    }
    signal(invocation, signal) {
        return namedContainerSignal({ engine: this.#setup.options.engine, name: invocation.name }, signal);
    }
}
export const dockerRunRuntime = defineContainerRuntime({
    name: DOCKER_RUN_RUNTIME,
    optionsSchema: DockerRunOptions,
    prepare: (context) => Promise.resolve(new DockerRunTarget({
        options: context.options,
        projectRoot: context.projectRoot,
        hostUser: context.hostUser,
    })),
});
