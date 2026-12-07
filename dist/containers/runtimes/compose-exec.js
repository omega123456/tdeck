import { strictObject } from 'valibot';
import { defineContainerRuntime, } from "../../plugins/container-contracts.js";
import { ComposeTarget, composeProjectEntries, discoverComposeService, } from "./compose-base.js";
import { envFlags, ExtraArgumentsOption, pidRecordingArgv, pidSignalArgv, } from "./shared.js";
export const COMPOSE_EXEC_RUNTIME = 'compose-exec';
const ComposeExecOptions = strictObject({
    ...composeProjectEntries,
    execArgs: ExtraArgumentsOption,
});
class ComposeExecTarget extends ComposeTarget {
    command(invocation) {
        return {
            argv: [
                ...this.compose,
                'exec',
                '-T',
                '--workdir',
                invocation.workdir,
                ...envFlags(invocation.env),
                ...this.options.execArgs,
                this.options.service,
                ...pidRecordingArgv(invocation),
            ],
            env: invocation.env,
        };
    }
    signal(invocation, signal) {
        return [
            ...this.compose,
            'exec',
            '-T',
            this.options.service,
            ...pidSignalArgv(invocation, signal),
        ];
    }
}
export const composeExecRuntime = defineContainerRuntime({
    name: COMPOSE_EXEC_RUNTIME,
    optionsSchema: ComposeExecOptions,
    prepare: async (context) => new ComposeExecTarget(context.options, await discoverComposeService(context)),
});
