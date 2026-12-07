import { cp, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ContainerSetupError, } from "../plugins/container-contracts.js";
import { RUNNER_REPORTERS_DIR } from "../presets/shared.js";
import { captureCommand, currentHostUser } from "./capture.js";
import { PathMap } from "./path-map.js";
const STAGING_DIR = '.tdeck';
const STAGED_REPORTERS_DIR = 'runner-reporters';
const MODULE_MANIFEST = 'package.json';
const ESM_MANIFEST = `${JSON.stringify({ type: 'module' })}\n`;
export class ContainerSessions {
    #settings;
    #prepared = new Map();
    #stagedReporters = null;
    constructor(settings) {
        this.#settings = settings;
    }
    prepare(container) {
        const existing = this.#prepared.get(container.name);
        if (existing !== undefined)
            return existing;
        const prepared = this.#prepareOnce(container);
        this.#prepared.set(container.name, prepared);
        return prepared;
    }
    async #prepareOnce(container) {
        const settings = this.#settings;
        const target = await container.runtime.prepare({
            projectRoot: settings.projectRoot,
            options: container.options,
            hostUser: settings.hostUser,
            capture: settings.capture,
        });
        const detected = new PathMap({
            mounts: [...container.mounts, ...target.mounts],
            shadowed: target.shadowed,
        });
        this.#containerPathOf(detected, {
            hostPath: settings.outputDir,
            container: container,
        });
        const stagedReporters = await this.#stageReporters();
        const reporters = this.#containerPathOf(detected, {
            hostPath: stagedReporters,
            container: container,
        });
        return {
            container: container,
            target: target,
            paths: detected.withMount({
                host: settings.reportersDir,
                container: reporters,
            }),
        };
    }
    #containerPathOf(paths, visibility) {
        const containerPath = paths.toContainer(visibility.hostPath);
        if (containerPath !== null)
            return containerPath;
        const shown = path.relative(this.#settings.projectRoot, visibility.hostPath);
        throw new ContainerSetupError(`container "${visibility.container.name}": ${shown} is not visible inside the container; mount it or list it under mounts:`);
    }
    #stageReporters() {
        this.#stagedReporters ??= stageRunnerReporters(this.#settings);
        return this.#stagedReporters;
    }
}
async function stageRunnerReporters(settings) {
    const stagingDir = path.join(settings.outputDir, STAGING_DIR);
    const stagedDir = path.join(stagingDir, STAGED_REPORTERS_DIR);
    await mkdir(stagingDir, { recursive: true });
    await writeFile(path.join(stagingDir, MODULE_MANIFEST), ESM_MANIFEST);
    await cp(settings.reportersDir, stagedDir, { recursive: true, force: true });
    return stagedDir;
}
export const containerSessionsFor = (locations) => new ContainerSessions({
    projectRoot: locations.projectRoot,
    outputDir: locations.outputDir,
    reportersDir: RUNNER_REPORTERS_DIR,
    hostUser: currentHostUser(),
    capture: captureCommand,
});
