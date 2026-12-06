import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  function_,
  is,
  looseObject,
  optional,
  safeParse,
  string,
  union,
  unknown,
  type InferOutput,
} from 'valibot';
import { installedPackageDir, isFile } from '../files.ts';
import type { PluginRegistrars } from './contracts.ts';

export class PluginLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PluginLoadError';
  }
}

export interface PluginRequest {
  readonly specifier: string;
  readonly configDir: string;
  readonly registrars: PluginRegistrars;
}

const NODE_MODULES = 'node_modules';
const PACKAGE_MANIFEST = 'package.json';
const RELATIVE_PREFIX = '.';
const TYPESCRIPT_EXTENSIONS = ['.ts', '.mts', '.cts'];

const ConditionTarget = union([string(), looseObject({ default: string() })]);

const ConditionMap = looseObject({
  import: optional(ConditionTarget),
  default: optional(ConditionTarget),
});

const DotExports = looseObject({ '.': union([string(), ConditionMap]) });

const PackageManifest = looseObject({
  exports: optional(unknown()),
  module: optional(string()),
  main: optional(string()),
});

const PluginModule = looseObject({ default: function_() });

type ConditionTarget = InferOutput<typeof ConditionTarget>;
type ConditionMap = InferOutput<typeof ConditionMap>;

const isFileSpecifier = (specifier: string): boolean =>
  specifier.startsWith(RELATIVE_PREFIX) || path.isAbsolute(specifier);

const isTypeScript = (file: string): boolean =>
  TYPESCRIPT_EXTENSIONS.includes(path.extname(file));

const isInsideNodeModules = (file: string): boolean =>
  file.split(path.sep).includes(NODE_MODULES);

const isTypeScriptPackage = (file: string): boolean =>
  isTypeScript(file) && isInsideNodeModules(file);

const targetPath = (target: ConditionTarget | undefined): string | undefined =>
  typeof target === 'object' ? target.default : target;

function conditionCandidates(conditions: string | ConditionMap) {
  if (typeof conditions === 'string') return [conditions];
  return [targetPath(conditions.import), targetPath(conditions.default)];
}

function exportsCandidates(exportsField: unknown): (string | undefined)[] {
  if (typeof exportsField === 'string') return [exportsField];
  if (is(DotExports, exportsField)) {
    return conditionCandidates(exportsField['.']);
  }
  if (is(ConditionMap, exportsField)) return conditionCandidates(exportsField);
  return [];
}

function readManifest(packageDir: string, name: string) {
  const manifestFile = path.join(packageDir, PACKAGE_MANIFEST);
  const manifest = safeParse(
    PackageManifest,
    JSON.parse(readFileSync(manifestFile, 'utf8')),
  );
  if (!manifest.success) {
    throw new PluginLoadError(`package "${name}" has an invalid package.json`);
  }
  return manifest.output;
}

function packageEntry(packageDir: string, name: string): string {
  const manifest = readManifest(packageDir, name);
  const entry = [
    ...exportsCandidates(manifest.exports),
    manifest.module,
    manifest.main,
  ]
    .filter((candidate) => candidate !== undefined)
    .map((candidate) => path.resolve(packageDir, candidate))
    .find(isFile);
  if (entry === undefined) {
    throw new PluginLoadError(`package "${name}" has no entry file to import`);
  }
  return entry;
}

function packagePluginFile(name: string, configDir: string): string {
  const packageDir = installedPackageDir(name, configDir);
  if (packageDir === undefined) {
    throw new PluginLoadError(
      `package "${name}" is not installed in ${configDir} or above`,
    );
  }
  return packageEntry(packageDir, name);
}

function relativePluginFile(specifier: string, configDir: string): string {
  const file = path.resolve(configDir, specifier);
  if (!isFile(file)) throw new PluginLoadError(`no plugin file at ${file}`);
  return file;
}

export function pluginFile(specifier: string, configDir: string): string {
  const file = isFileSpecifier(specifier)
    ? relativePluginFile(specifier, configDir)
    : packagePluginFile(specifier, configDir);
  if (isTypeScriptPackage(file)) {
    throw new PluginLoadError(
      `plugin "${specifier}" is TypeScript inside node_modules, where Node does not strip types; the package must ship JavaScript`,
    );
  }
  return file;
}

export async function loadPlugin(request: PluginRequest): Promise<void> {
  const file = pluginFile(request.specifier, request.configDir);
  const imported: unknown = await import(pathToFileURL(file).href);
  const plugin = safeParse(PluginModule, imported);
  if (!plugin.success) {
    throw new PluginLoadError(
      `plugin "${request.specifier}" has no default export function`,
    );
  }
  await plugin.output.default(request.registrars);
}
