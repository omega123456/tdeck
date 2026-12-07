import { boolean, optional, strictObject } from 'valibot';
import { defineContainerRuntime, } from "../../plugins/container-contracts.js";
import { ComposeTarget, composeProjectEntries, discoverComposeService, } from "./compose-base.js";
import { envFlags, ExtraArgumentsOption, namedContainerSignal, } from "./shared.js";
export const COMPOSE_RUNTIME = 'compose';
const ComposeRunOptions = strictObject({
    ...composeProjectEntries,
    deps: optional(boolean(), false),
    runArgs: ExtraArgumentsOption,
});
class ComposeRunTarget extends ComposeTarget {
    command(invocation) {
        const dependencyFlags = this.options.deps ? [] : ['--no-deps'];
        return {
            argv: [
                ...this.compose,
                'run',
                '--rm',
                '-T',
                '--name',
                invocation.name,
                ...dependencyFlags,
                '--workdir',
                invocation.workdir,
                ...envFlags(invocation.env),
                ...this.options.runArgs,
                this.options.service,
                ...invocation.argv,
            ],
            env: invocation.env,
        };
    }
    signal(invocation, signal) {
        return namedContainerSignal({ engine: this.options.engine, name: invocation.name }, signal);
    }
}
export const composeRuntime = defineContainerRuntime({
    name: COMPOSE_RUNTIME,
    optionsSchema: ComposeRunOptions,
    prepare: async (context) => new ComposeRunTarget(context.options, await discoverComposeService(context)),
});
