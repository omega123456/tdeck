import path from 'node:path';
import { validateAgainst } from "./issues.js";
import { allSucceeded, failed, succeeded, unknownName, } from "./problems.js";
import { CONTAINER_KEYS, } from "./schema.js";
export const DEFAULT_PASS_ENV = ['CI'];
const CONTAINERS_KEY = 'containers';
const DEFAULT_CONTAINER_KEY = 'container';
const DEFAULT_CONTAINER_NAME = 'default';
const COMMON_KEYS = new Set(CONTAINER_KEYS);
function entryKeysOf(schema) {
    if (!('entries' in schema))
        return [];
    const entries = schema.entries;
    if (typeof entries !== 'object')
        return [];
    if (entries === null)
        return [];
    return Object.keys(entries);
}
const runtimeOptionsOf = (definition) => Object.fromEntries(Object.entries(definition).filter(([key]) => !COMMON_KEYS.has(key)));
function resolveDefinition(scope, definition, site) {
    const runtimes = scope.registries.containerRuntimes;
    const runtime = runtimes.get(definition.runtime);
    if (runtime === undefined) {
        return failed([
            scope.source.problemAt({
                path: [...site.path, 'runtime'],
                ...unknownName(runtimes, definition.runtime),
            }),
        ]);
    }
    const options = validateAgainst(runtime.optionsSchema, runtimeOptionsOf(definition), {
        source: scope.source,
        prefix: site.path,
        knownKeys: [...CONTAINER_KEYS, ...entryKeysOf(runtime.optionsSchema)],
    });
    if (!options.ok)
        return options;
    return succeeded({
        name: site.name,
        runtime: runtime,
        options: options.value,
        mounts: (definition.mounts ?? []).map((mount) => ({
            host: path.resolve(scope.projectRoot, mount.host),
            container: mount.container,
        })),
        passEnv: definition.passEnv ?? DEFAULT_PASS_ENV,
    });
}
const catalogueNames = (named) => ({
    kind: 'container',
    names: () => [...named.keys()],
});
function namedContainer(scope, named, lookup) {
    const container = named.get(lookup.name);
    if (container !== undefined)
        return succeeded(container);
    return failed([
        scope.source.problemAt({
            path: lookup.path,
            ...unknownName(catalogueNames(named), lookup.name),
        }),
    ]);
}
function referencedContainer(scope, reference, site) {
    if (typeof reference === 'string') {
        return namedContainer(scope, site.named, {
            name: reference,
            path: site.path,
        });
    }
    return resolveDefinition(scope, reference, site);
}
function fallbackContainer(scope, config, named) {
    if (config.container === undefined)
        return succeeded(null);
    return referencedContainer(scope, config.container, {
        name: DEFAULT_CONTAINER_NAME,
        path: [DEFAULT_CONTAINER_KEY],
        named: named,
    });
}
export function containerCatalogueFor(scope, config) {
    const definitions = allSucceeded(Object.entries(config.containers).map(([name, definition]) => resolveDefinition(scope, definition, {
        name: name,
        path: [CONTAINERS_KEY, name],
    })));
    if (!definitions.ok)
        return definitions;
    const named = new Map(definitions.value.map((container) => [container.name, container]));
    const fallback = fallbackContainer(scope, config, named);
    if (!fallback.ok)
        return fallback;
    return succeeded({ named: named, fallback: fallback.value });
}
export function suiteContainerFor(scope, request) {
    if (request.reference === false)
        return succeeded(null);
    if (request.reference === undefined) {
        return succeeded(request.catalogue.fallback);
    }
    return referencedContainer(scope, request.reference, {
        name: `${request.key} (inline)`,
        path: request.path,
        named: request.catalogue.named,
    });
}
function suiteContainerPlacement(scope, request) {
    if (request.suiteContainer !== null) {
        return succeeded(request.suiteContainer);
    }
    return failed([
        scope.source.problemAt({
            path: request.path,
            message: 'container: true needs the suite to run in a container',
        }),
    ]);
}
export function stepContainerFor(scope, request) {
    if (request.placement === undefined)
        return succeeded(null);
    if (request.placement === true) {
        return suiteContainerPlacement(scope, request);
    }
    return namedContainer(scope, request.catalogue.named, {
        name: request.placement,
        path: request.path,
    });
}
