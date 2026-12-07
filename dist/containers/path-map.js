import path from 'node:path';
const CONTAINER_SEPARATOR = path.posix.sep;
const REGEXP_SPECIAL_CHARACTERS = /[.*+?^${}()|[\]\\]/g;
const ESCAPED_MATCH = '\\$&';
const GLOBAL_FLAG = 'g';
const PATH_CHARACTER_BEFORE = String.raw `(?<![\w.@/\\-])`;
const PATH_TAIL = String.raw `(?:[\\/][^\s,;:="']*)?`;
const PATH_CHARACTER_AFTER = String.raw `(?![\w.@-])`;
const ALTERNATIVE_SEPARATOR = '|';
const escapeForPattern = (text) => text.replace(REGEXP_SPECIAL_CHARACTERS, ESCAPED_MATCH);
function isWithin(base, candidate, separator) {
    if (candidate === base)
        return true;
    const directory = base.endsWith(separator) ? base : `${base}${separator}`;
    return candidate.startsWith(directory);
}
const longerMount = (chosen, candidate, sideOf) => {
    if (chosen === undefined)
        return candidate;
    return sideOf(candidate).length > sideOf(chosen).length ? candidate : chosen;
};
const hostSide = (mount) => mount.host;
const containerSide = (mount) => mount.container;
function hidesPath(check) {
    const deeperThanMount = check.shadow.length > check.mount.container.length;
    if (!deeperThanMount)
        return false;
    return isWithin(check.shadow, check.containerPath, CONTAINER_SEPARATOR);
}
const portablePath = (relativePath) => relativePath.split(path.sep).join(CONTAINER_SEPARATOR);
function hostPathPattern(mounts) {
    if (mounts.length === 0)
        return null;
    const hostsLongestFirst = [...new Set(mounts.map(hostSide))].toSorted((left, right) => right.length - left.length);
    const alternatives = hostsLongestFirst
        .map(escapeForPattern)
        .join(ALTERNATIVE_SEPARATOR);
    return new RegExp(`${PATH_CHARACTER_BEFORE}(?:${alternatives})${PATH_TAIL}${PATH_CHARACTER_AFTER}`, GLOBAL_FLAG);
}
export class PathMap {
    #mounts;
    #shadowed;
    #hostPathPattern;
    constructor(parts) {
        this.#mounts = parts.mounts;
        this.#shadowed = parts.shadowed;
        this.#hostPathPattern = hostPathPattern(parts.mounts);
    }
    static identity() {
        return new PathMap({ mounts: [], shadowed: [] });
    }
    withMount(mount) {
        return new PathMap({
            mounts: [mount, ...this.#mounts],
            shadowed: this.#shadowed,
        });
    }
    toContainer(hostPath) {
        const mount = this.#mounts
            .filter((candidate) => isWithin(candidate.host, hostPath, path.sep))
            .reduce((chosen, candidate) => longerMount(chosen, candidate, hostSide), undefined);
        if (mount === undefined)
            return null;
        const relativePath = portablePath(path.relative(mount.host, hostPath));
        const containerPath = path.posix.join(mount.container, relativePath);
        if (this.#isShadowed(containerPath, mount))
            return null;
        return containerPath;
    }
    toHost = (containerPath) => {
        if (!path.posix.isAbsolute(containerPath))
            return containerPath;
        const mount = this.#mounts
            .filter((candidate) => isWithin(candidate.container, containerPath, CONTAINER_SEPARATOR))
            .reduce((chosen, candidate) => longerMount(chosen, candidate, containerSide), undefined);
        if (mount === undefined)
            return containerPath;
        if (this.#isShadowed(containerPath, mount))
            return containerPath;
        const relativePath = path.posix.relative(mount.container, containerPath);
        return path.join(mount.host, relativePath);
    };
    rewriteText = (text) => {
        const wholePath = this.toContainer(text);
        if (wholePath !== null)
            return wholePath;
        if (this.#hostPathPattern === null)
            return text;
        return text.replace(this.#hostPathPattern, (hostPath) => this.toContainer(hostPath) ?? hostPath);
    };
    #isShadowed(containerPath, mount) {
        return this.#shadowed.some((shadow) => hidesPath({ shadow: shadow, containerPath: containerPath, mount: mount }));
    }
}
