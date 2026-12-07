import type { ContainerRuntime } from './container-contracts.ts';
import type {
  CoverageAdapter,
  PluginRegistrars,
  Preset,
  Registrar,
  ReporterDefinition,
  ResultAdapter,
  WarningDetector,
} from './contracts.ts';

interface Named {
  readonly name: string;
}

export class DuplicateRegistrationError extends Error {
  readonly kind: string;
  readonly entryName: string;

  constructor(kind: string, entryName: string) {
    super(`${kind} "${entryName}" is already registered`);
    this.name = 'DuplicateRegistrationError';
    this.kind = kind;
    this.entryName = entryName;
  }
}

export class Registry<TEntry extends Named> implements Registrar<TEntry> {
  readonly kind: string;
  readonly #entries = new Map<string, TEntry>();

  constructor(kind: string) {
    this.kind = kind;
  }

  register(entry: TEntry): void {
    if (this.#entries.has(entry.name)) {
      throw new DuplicateRegistrationError(this.kind, entry.name);
    }
    this.#entries.set(entry.name, entry);
  }

  get(name: string): TEntry | undefined {
    return this.#entries.get(name);
  }

  has(name: string): boolean {
    return this.#entries.has(name);
  }

  names(): string[] {
    return [...this.#entries.keys()];
  }

  values(): TEntry[] {
    return [...this.#entries.values()];
  }
}

export class Registries implements PluginRegistrars {
  readonly resultAdapters = new Registry<ResultAdapter>('result format');
  readonly coverageAdapters = new Registry<CoverageAdapter>('coverage format');
  readonly presets = new Registry<Preset>('preset');
  readonly reporters = new Registry<ReporterDefinition>('reporter');
  readonly detectors = new Registry<WarningDetector>('warning detector');
  readonly containerRuntimes = new Registry<ContainerRuntime>(
    'container runtime',
  );
}
