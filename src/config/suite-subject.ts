import path from 'node:path';
import type { Registries } from '../plugins/registry.ts';
import type {
  PathSegment,
  Problem,
  ProblemDetails,
  SourceLines,
} from './problems.ts';
import type { RunSettings } from './resolved.ts';
import type { SuiteConfig } from './schema.ts';
import type { ContainerCatalogue, ContainerScope } from './suite-container.ts';

export interface SharedContext {
  readonly registries: Registries;
  readonly source: SourceLines;
  readonly settings: RunSettings;
  readonly containers: ContainerCatalogue;
}

const SUITES_KEY = 'suites';
const CURRENT_DIR = '.';

export class SuiteSubject {
  readonly key: string;
  readonly config: SuiteConfig;
  readonly shared: SharedContext;
  readonly cwd: string;

  constructor(key: string, config: SuiteConfig, shared: SharedContext) {
    this.key = key;
    this.config = config;
    this.shared = shared;
    this.cwd = path.resolve(
      shared.settings.projectRoot,
      config.cwd ?? CURRENT_DIR,
    );
  }

  get registries(): Registries {
    return this.shared.registries;
  }

  get containerScope(): ContainerScope {
    return {
      registries: this.shared.registries,
      source: this.shared.source,
      projectRoot: this.shared.settings.projectRoot,
    };
  }

  get coverageOn(): boolean {
    const declaresCoverage = this.config.coverage !== undefined;
    return declaresCoverage && this.shared.settings.coverage;
  }

  path(segments: readonly PathSegment[]): PathSegment[] {
    return [SUITES_KEY, this.key, ...segments];
  }

  problem(segments: readonly PathSegment[], details: ProblemDetails): Problem {
    return this.shared.source.problemAt({
      path: this.path(segments),
      message: details.message,
      suggestion: details.suggestion,
    });
  }

  resolvePath(relativePath: string): string {
    return path.resolve(this.cwd, relativePath);
  }
}
