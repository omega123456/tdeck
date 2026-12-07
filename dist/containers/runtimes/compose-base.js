import { array, optional } from 'valibot';
import { composeServiceFrom } from "../compose-config.js";
import { EngineOption, NameOption, successfulOutput } from "./shared.js";
const ALL_PROFILES = '*';
export const composeProjectEntries = {
    service: NameOption,
    files: optional(array(NameOption), []),
    project: optional(NameOption),
    profiles: optional(array(NameOption)),
    engine: EngineOption,
};
const fileFlags = (files) => files.flatMap((file) => ['--file', file]);
const projectFlags = (project) => project === undefined ? [] : ['--project-name', project];
const profileFlags = (profiles) => profiles.flatMap((profile) => ['--profile', profile]);
export const composeArguments = (options, profiles) => [
    ...options.engine,
    'compose',
    ...fileFlags(options.files),
    ...projectFlags(options.project),
    ...profileFlags(profiles),
];
export async function discoverComposeService(context) {
    const captured = await context.capture({
        argv: [
            ...composeArguments(context.options, [ALL_PROFILES]),
            'config',
            '--format',
            'json',
        ],
        cwd: context.projectRoot,
    });
    return composeServiceFrom(successfulOutput(captured, 'docker compose config'), context.options.service);
}
export class ComposeTarget {
    mounts;
    shadowed;
    options;
    compose;
    constructor(options, service) {
        this.options = options;
        this.mounts = service.mounts;
        this.shadowed = service.shadowed;
        this.compose = composeArguments(options, options.profiles ?? service.profiles);
    }
}
