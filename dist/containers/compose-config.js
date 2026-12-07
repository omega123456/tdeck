import { array, looseObject, optional, parse, record, string, union, unknown, } from 'valibot';
import { didYouMean } from "../config/problems.js";
import { ContainerSetupError, } from "../plugins/container-contracts.js";
const BIND_VOLUME = 'bind';
const TMPFS_OPTIONS_SEPARATOR = ':';
const LIST_SEPARATOR = ', ';
const VolumeSchema = looseObject({
    type: string(),
    source: optional(string()),
    target: string(),
});
const ServiceSchema = looseObject({
    profiles: optional(array(string()), []),
    depends_on: optional(record(string(), unknown()), {}),
    volumes: optional(array(VolumeSchema), []),
    tmpfs: optional(union([string(), array(string())]), []),
});
const ComposeProjectSchema = looseObject({
    services: record(string(), ServiceSchema),
});
function dependencyClosure(services, root) {
    const visited = new Set();
    const pending = [root];
    while (pending.length > 0) {
        const name = pending.pop();
        if (name === undefined || visited.has(name))
            continue;
        visited.add(name);
        pending.push(...Object.keys(services[name]?.depends_on ?? {}));
    }
    return [...visited];
}
const profilesOf = (services, root) => [
    ...new Set(dependencyClosure(services, root).flatMap((name) => services[name]?.profiles ?? [])),
];
const isBindMount = (volume) => volume.type === BIND_VOLUME && volume.source !== undefined;
const mountOf = (volume) => volume.source === undefined
    ? []
    : [{ host: volume.source, container: volume.target }];
const tmpfsTargets = (tmpfs) => [tmpfs].flat().map((entry) => entry.split(TMPFS_OPTIONS_SEPARATOR)[0]);
function missingService(services, name) {
    const known = Object.keys(services);
    const suggestion = didYouMean(name, known);
    const hint = suggestion === null ? '' : `; ${suggestion}`;
    return new ContainerSetupError(`compose service "${name}" not found (services: ${known.join(LIST_SEPARATOR)})${hint}`);
}
export function composeServiceFrom(configJson, serviceName) {
    const services = parse(ComposeProjectSchema, JSON.parse(configJson)).services;
    const service = services[serviceName];
    if (service === undefined)
        throw missingService(services, serviceName);
    const binds = service.volumes.filter(isBindMount);
    const hidden = service.volumes.filter((volume) => !isBindMount(volume));
    return {
        mounts: binds.flatMap(mountOf),
        shadowed: [
            ...hidden.map((volume) => volume.target),
            ...tmpfsTargets(service.tmpfs),
        ],
        profiles: profilesOf(services, serviceName),
    };
}
