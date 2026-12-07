import path from 'node:path';
const SUITES_KEY = 'suites';
const CURRENT_DIR = '.';
export class SuiteSubject {
    key;
    config;
    shared;
    cwd;
    constructor(key, config, shared) {
        this.key = key;
        this.config = config;
        this.shared = shared;
        this.cwd = path.resolve(shared.settings.projectRoot, config.cwd ?? CURRENT_DIR);
    }
    get registries() {
        return this.shared.registries;
    }
    get containerScope() {
        return {
            registries: this.shared.registries,
            source: this.shared.source,
            projectRoot: this.shared.settings.projectRoot,
        };
    }
    get coverageOn() {
        const declaresCoverage = this.config.coverage !== undefined;
        return declaresCoverage && this.shared.settings.coverage;
    }
    path(segments) {
        return [SUITES_KEY, this.key, ...segments];
    }
    problem(segments, details) {
        return this.shared.source.problemAt({
            path: this.path(segments),
            message: details.message,
            suggestion: details.suggestion,
        });
    }
    resolvePath(relativePath) {
        return path.resolve(this.cwd, relativePath);
    }
}
