export class DuplicateRegistrationError extends Error {
    kind;
    entryName;
    constructor(kind, entryName) {
        super(`${kind} "${entryName}" is already registered`);
        this.name = 'DuplicateRegistrationError';
        this.kind = kind;
        this.entryName = entryName;
    }
}
export class Registry {
    kind;
    #entries = new Map();
    constructor(kind) {
        this.kind = kind;
    }
    register(entry) {
        if (this.#entries.has(entry.name)) {
            throw new DuplicateRegistrationError(this.kind, entry.name);
        }
        this.#entries.set(entry.name, entry);
    }
    get(name) {
        return this.#entries.get(name);
    }
    has(name) {
        return this.#entries.has(name);
    }
    names() {
        return [...this.#entries.keys()];
    }
    values() {
        return [...this.#entries.values()];
    }
}
export class Registries {
    resultAdapters = new Registry('result format');
    coverageAdapters = new Registry('coverage format');
    presets = new Registry('preset');
    reporters = new Registry('reporter');
    detectors = new Registry('warning detector');
    containerRuntimes = new Registry('container runtime');
}
