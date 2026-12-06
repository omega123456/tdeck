var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { function_, is, looseObject, optional, safeParse, string, union, unknown, } from 'valibot';
import { installedPackageDir, isFile } from "../files.js";
export class PluginLoadError extends Error {
    constructor(message) {
        super(message);
        this.name = 'PluginLoadError';
    }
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
const isFileSpecifier = (specifier) => specifier.startsWith(RELATIVE_PREFIX) || path.isAbsolute(specifier);
const isTypeScript = (file) => TYPESCRIPT_EXTENSIONS.includes(path.extname(file));
const isInsideNodeModules = (file) => file.split(path.sep).includes(NODE_MODULES);
const isTypeScriptPackage = (file) => isTypeScript(file) && isInsideNodeModules(file);
const targetPath = (target) => typeof target === 'object' ? target.default : target;
function conditionCandidates(conditions) {
    if (typeof conditions === 'string')
        return [conditions];
    return [targetPath(conditions.import), targetPath(conditions.default)];
}
function exportsCandidates(exportsField) {
    if (typeof exportsField === 'string')
        return [exportsField];
    if (is(DotExports, exportsField)) {
        return conditionCandidates(exportsField['.']);
    }
    if (is(ConditionMap, exportsField))
        return conditionCandidates(exportsField);
    return [];
}
function readManifest(packageDir, name) {
    const manifestFile = path.join(packageDir, PACKAGE_MANIFEST);
    const manifest = safeParse(PackageManifest, JSON.parse(readFileSync(manifestFile, 'utf8')));
    if (!manifest.success) {
        throw new PluginLoadError(`package "${name}" has an invalid package.json`);
    }
    return manifest.output;
}
function packageEntry(packageDir, name) {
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
function packagePluginFile(name, configDir) {
    const packageDir = installedPackageDir(name, configDir);
    if (packageDir === undefined) {
        throw new PluginLoadError(`package "${name}" is not installed in ${configDir} or above`);
    }
    return packageEntry(packageDir, name);
}
function relativePluginFile(specifier, configDir) {
    const file = path.resolve(configDir, specifier);
    if (!isFile(file))
        throw new PluginLoadError(`no plugin file at ${file}`);
    return file;
}
export function pluginFile(specifier, configDir) {
    const file = isFileSpecifier(specifier)
        ? relativePluginFile(specifier, configDir)
        : packagePluginFile(specifier, configDir);
    if (isTypeScriptPackage(file)) {
        throw new PluginLoadError(`plugin "${specifier}" is TypeScript inside node_modules, where Node does not strip types; the package must ship JavaScript`);
    }
    return file;
}
export async function loadPlugin(request) {
    const file = pluginFile(request.specifier, request.configDir);
    const imported = await import(__rewriteRelativeImportExtension(pathToFileURL(file).href));
    const plugin = safeParse(PluginModule, imported);
    if (!plugin.success) {
        throw new PluginLoadError(`plugin "${request.specifier}" has no default export function`);
    }
    await plugin.output.default(request.registrars);
}
