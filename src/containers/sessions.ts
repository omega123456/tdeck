import { cp, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ResolvedContainer, RunSettings } from '../config/resolved.ts';
import {
  ContainerSetupError,
  type CommandCapture,
  type ContainerTarget,
  type HostUser,
} from '../plugins/container-contracts.ts';
import { RUNNER_REPORTERS_DIR } from '../presets/shared.ts';
import { captureCommand, currentHostUser } from './capture.ts';
import { PathMap } from './path-map.ts';

const STAGING_DIR = '.tdeck';
const STAGED_REPORTERS_DIR = 'runner-reporters';
const MODULE_MANIFEST = 'package.json';
const ESM_MANIFEST = `${JSON.stringify({ type: 'module' })}\n`;

export interface PreparedContainer {
  readonly container: ResolvedContainer;
  readonly target: ContainerTarget;
  readonly paths: PathMap;
}

export interface ContainerSessionSettings {
  readonly projectRoot: string;
  readonly outputDir: string;
  readonly reportersDir: string;
  readonly hostUser: HostUser | null;
  readonly capture: CommandCapture;
}

interface Visibility {
  readonly hostPath: string;
  readonly container: ResolvedContainer;
}

export class ContainerSessions {
  readonly #settings: ContainerSessionSettings;
  readonly #prepared = new Map<string, Promise<PreparedContainer>>();
  #stagedReporters: Promise<string> | null = null;

  constructor(settings: ContainerSessionSettings) {
    this.#settings = settings;
  }

  prepare(container: ResolvedContainer): Promise<PreparedContainer> {
    const existing = this.#prepared.get(container.name);
    if (existing !== undefined) return existing;
    const prepared = this.#prepareOnce(container);
    this.#prepared.set(container.name, prepared);
    return prepared;
  }

  async #prepareOnce(container: ResolvedContainer): Promise<PreparedContainer> {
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

  #containerPathOf(paths: PathMap, visibility: Visibility): string {
    const containerPath = paths.toContainer(visibility.hostPath);
    if (containerPath !== null) return containerPath;
    const shown = path.relative(
      this.#settings.projectRoot,
      visibility.hostPath,
    );
    throw new ContainerSetupError(
      `container "${visibility.container.name}": ${shown} is not visible inside the container; mount it or list it under mounts:`,
    );
  }

  #stageReporters(): Promise<string> {
    this.#stagedReporters ??= stageRunnerReporters(this.#settings);
    return this.#stagedReporters;
  }
}

async function stageRunnerReporters(
  settings: ContainerSessionSettings,
): Promise<string> {
  const stagingDir = path.join(settings.outputDir, STAGING_DIR);
  const stagedDir = path.join(stagingDir, STAGED_REPORTERS_DIR);
  await mkdir(stagingDir, { recursive: true });
  await writeFile(path.join(stagingDir, MODULE_MANIFEST), ESM_MANIFEST);
  await cp(settings.reportersDir, stagedDir, { recursive: true, force: true });
  return stagedDir;
}

export type RunLocations = Pick<RunSettings, 'projectRoot' | 'outputDir'>;

export const containerSessionsFor = (
  locations: RunLocations,
): ContainerSessions =>
  new ContainerSessions({
    projectRoot: locations.projectRoot,
    outputDir: locations.outputDir,
    reportersDir: RUNNER_REPORTERS_DIR,
    hostUser: currentHostUser(),
    capture: captureCommand,
  });
