import path from 'node:path';
import type { ContainerMount } from '../plugins/container-contracts.ts';

const CONTAINER_SEPARATOR = path.posix.sep;
const REGEXP_SPECIAL_CHARACTERS = /[.*+?^${}()|[\]\\]/g;
const ESCAPED_MATCH = '\\$&';
const GLOBAL_FLAG = 'g';
const PATH_CHARACTER_BEFORE = String.raw`(?<![\w.@/\\-])`;
const PATH_TAIL = String.raw`(?:[\\/][^\s,;:="']*)?`;
const PATH_CHARACTER_AFTER = String.raw`(?![\w.@-])`;
const ALTERNATIVE_SEPARATOR = '|';

export interface PathMapParts {
  readonly mounts: readonly ContainerMount[];
  readonly shadowed: readonly string[];
}

const escapeForPattern = (text: string): string =>
  text.replace(REGEXP_SPECIAL_CHARACTERS, ESCAPED_MATCH);

function isWithin(base: string, candidate: string, separator: string): boolean {
  if (candidate === base) return true;
  const directory = base.endsWith(separator) ? base : `${base}${separator}`;
  return candidate.startsWith(directory);
}

const longerMount = (
  chosen: ContainerMount | undefined,
  candidate: ContainerMount,
  sideOf: (mount: ContainerMount) => string,
): ContainerMount => {
  if (chosen === undefined) return candidate;
  return sideOf(candidate).length > sideOf(chosen).length ? candidate : chosen;
};

const hostSide = (mount: ContainerMount): string => mount.host;
const containerSide = (mount: ContainerMount): string => mount.container;

interface ShadowCheck {
  readonly shadow: string;
  readonly containerPath: string;
  readonly mount: ContainerMount;
}

function hidesPath(check: ShadowCheck): boolean {
  const deeperThanMount = check.shadow.length > check.mount.container.length;
  if (!deeperThanMount) return false;
  return isWithin(check.shadow, check.containerPath, CONTAINER_SEPARATOR);
}

const portablePath = (relativePath: string): string =>
  relativePath.split(path.sep).join(CONTAINER_SEPARATOR);

function hostPathPattern(mounts: readonly ContainerMount[]): RegExp | null {
  if (mounts.length === 0) return null;
  const hostsLongestFirst = [...new Set(mounts.map(hostSide))].toSorted(
    (left, right) => right.length - left.length,
  );
  const alternatives = hostsLongestFirst
    .map(escapeForPattern)
    .join(ALTERNATIVE_SEPARATOR);
  return new RegExp(
    `${PATH_CHARACTER_BEFORE}(?:${alternatives})${PATH_TAIL}${PATH_CHARACTER_AFTER}`,
    GLOBAL_FLAG,
  );
}

export class PathMap {
  readonly #mounts: readonly ContainerMount[];
  readonly #shadowed: readonly string[];
  readonly #hostPathPattern: RegExp | null;

  constructor(parts: PathMapParts) {
    this.#mounts = parts.mounts;
    this.#shadowed = parts.shadowed;
    this.#hostPathPattern = hostPathPattern(parts.mounts);
  }

  static identity(): PathMap {
    return new PathMap({ mounts: [], shadowed: [] });
  }

  withMount(mount: ContainerMount): PathMap {
    return new PathMap({
      mounts: [mount, ...this.#mounts],
      shadowed: this.#shadowed,
    });
  }

  toContainer(hostPath: string): string | null {
    const mount = this.#mounts
      .filter((candidate) => isWithin(candidate.host, hostPath, path.sep))
      .reduce<ContainerMount | undefined>(
        (chosen, candidate) => longerMount(chosen, candidate, hostSide),
        undefined,
      );
    if (mount === undefined) return null;
    const relativePath = portablePath(path.relative(mount.host, hostPath));
    const containerPath = path.posix.join(mount.container, relativePath);
    if (this.#isShadowed(containerPath, mount)) return null;
    return containerPath;
  }

  readonly toHost = (containerPath: string): string => {
    if (!path.posix.isAbsolute(containerPath)) return containerPath;
    const mount = this.#mounts
      .filter((candidate) =>
        isWithin(candidate.container, containerPath, CONTAINER_SEPARATOR),
      )
      .reduce<ContainerMount | undefined>(
        (chosen, candidate) => longerMount(chosen, candidate, containerSide),
        undefined,
      );
    if (mount === undefined) return containerPath;
    if (this.#isShadowed(containerPath, mount)) return containerPath;
    const relativePath = path.posix.relative(mount.container, containerPath);
    return path.join(mount.host, relativePath);
  };

  readonly rewriteText = (text: string): string => {
    const wholePath = this.toContainer(text);
    if (wholePath !== null) return wholePath;
    if (this.#hostPathPattern === null) return text;
    return text.replace(
      this.#hostPathPattern,
      (hostPath) => this.toContainer(hostPath) ?? hostPath,
    );
  };

  #isShadowed(containerPath: string, mount: ContainerMount): boolean {
    return this.#shadowed.some((shadow) =>
      hidesPath({ shadow: shadow, containerPath: containerPath, mount: mount }),
    );
  }
}
