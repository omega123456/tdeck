import path from 'node:path';
import type { GenericSchema } from 'valibot';
import type { Registries } from '../plugins/registry.ts';
import { validateAgainst } from './issues.ts';
import {
  allSucceeded,
  failed,
  succeeded,
  unknownName,
  type NameCatalogue,
  type Outcome,
  type PathSegment,
  type SourceLines,
} from './problems.ts';
import type { ResolvedContainer } from './resolved.ts';
import {
  CONTAINER_KEYS,
  type Config,
  type ContainerConfig,
  type ContainerReferenceConfig,
  type StepPlacementConfig,
} from './schema.ts';

export const DEFAULT_PASS_ENV: readonly string[] = ['CI'];

const CONTAINERS_KEY = 'containers';
const DEFAULT_CONTAINER_KEY = 'container';
const DEFAULT_CONTAINER_NAME = 'default';
const COMMON_KEYS = new Set<string>(CONTAINER_KEYS);

export interface ContainerCatalogue {
  readonly named: ReadonlyMap<string, ResolvedContainer>;
  readonly fallback: ResolvedContainer | null;
}

export interface ContainerScope {
  readonly registries: Registries;
  readonly source: SourceLines;
  readonly projectRoot: string;
}

interface DefinitionSite {
  readonly name: string;
  readonly path: readonly PathSegment[];
}

function entryKeysOf(schema: GenericSchema): string[] {
  if (!('entries' in schema)) return [];
  const entries = schema.entries;
  if (typeof entries !== 'object') return [];
  if (entries === null) return [];
  return Object.keys(entries);
}

const runtimeOptionsOf = (definition: ContainerConfig) =>
  Object.fromEntries(
    Object.entries(definition).filter(([key]) => !COMMON_KEYS.has(key)),
  );

function resolveDefinition(
  scope: ContainerScope,
  definition: ContainerConfig,
  site: DefinitionSite,
): Outcome<ResolvedContainer> {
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
  const options = validateAgainst(
    runtime.optionsSchema,
    runtimeOptionsOf(definition),
    {
      source: scope.source,
      prefix: site.path,
      knownKeys: [...CONTAINER_KEYS, ...entryKeysOf(runtime.optionsSchema)],
    },
  );
  if (!options.ok) return options;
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

const catalogueNames = (
  named: ReadonlyMap<string, ResolvedContainer>,
): NameCatalogue => ({
  kind: 'container',
  names: () => [...named.keys()],
});

interface NamedLookup {
  readonly name: string;
  readonly path: readonly PathSegment[];
}

function namedContainer(
  scope: ContainerScope,
  named: ReadonlyMap<string, ResolvedContainer>,
  lookup: NamedLookup,
): Outcome<ResolvedContainer> {
  const container = named.get(lookup.name);
  if (container !== undefined) return succeeded(container);
  return failed([
    scope.source.problemAt({
      path: lookup.path,
      ...unknownName(catalogueNames(named), lookup.name),
    }),
  ]);
}

interface ReferenceSite extends DefinitionSite {
  readonly named: ReadonlyMap<string, ResolvedContainer>;
}

function referencedContainer(
  scope: ContainerScope,
  reference: ContainerReferenceConfig,
  site: ReferenceSite,
): Outcome<ResolvedContainer> {
  if (typeof reference === 'string') {
    return namedContainer(scope, site.named, {
      name: reference,
      path: site.path,
    });
  }
  return resolveDefinition(scope, reference, site);
}

function fallbackContainer(
  scope: ContainerScope,
  config: Config,
  named: ReadonlyMap<string, ResolvedContainer>,
): Outcome<ResolvedContainer | null> {
  if (config.container === undefined) return succeeded(null);
  return referencedContainer(scope, config.container, {
    name: DEFAULT_CONTAINER_NAME,
    path: [DEFAULT_CONTAINER_KEY],
    named: named,
  });
}

export function containerCatalogueFor(
  scope: ContainerScope,
  config: Config,
): Outcome<ContainerCatalogue> {
  const definitions = allSucceeded(
    Object.entries(config.containers).map(([name, definition]) =>
      resolveDefinition(scope, definition, {
        name: name,
        path: [CONTAINERS_KEY, name],
      }),
    ),
  );
  if (!definitions.ok) return definitions;
  const named = new Map(
    definitions.value.map((container) => [container.name, container]),
  );
  const fallback = fallbackContainer(scope, config, named);
  if (!fallback.ok) return fallback;
  return succeeded({ named: named, fallback: fallback.value });
}

export interface SuiteContainerRequest {
  readonly key: string;
  readonly reference: ContainerReferenceConfig | false | undefined;
  readonly path: readonly PathSegment[];
  readonly catalogue: ContainerCatalogue;
}

export function suiteContainerFor(
  scope: ContainerScope,
  request: SuiteContainerRequest,
): Outcome<ResolvedContainer | null> {
  if (request.reference === false) return succeeded(null);
  if (request.reference === undefined) {
    return succeeded(request.catalogue.fallback);
  }
  return referencedContainer(scope, request.reference, {
    name: `${request.key} (inline)`,
    path: request.path,
    named: request.catalogue.named,
  });
}

export interface StepPlacementRequest {
  readonly placement: StepPlacementConfig | undefined;
  readonly suiteContainer: ResolvedContainer | null;
  readonly path: readonly PathSegment[];
  readonly catalogue: ContainerCatalogue;
}

function suiteContainerPlacement(
  scope: ContainerScope,
  request: StepPlacementRequest,
): Outcome<ResolvedContainer | null> {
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

export function stepContainerFor(
  scope: ContainerScope,
  request: StepPlacementRequest,
): Outcome<ResolvedContainer | null> {
  if (request.placement === undefined) return succeeded(null);
  if (request.placement === true) {
    return suiteContainerPlacement(scope, request);
  }
  return namedContainer(scope, request.catalogue.named, {
    name: request.placement,
    path: request.path,
  });
}
