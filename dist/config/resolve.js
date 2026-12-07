import { loadPlugin, PluginLoadError } from "../plugins/load.js";
import { DuplicateRegistrationError, } from "../plugins/registry.js";
import { validateAgainst } from "./issues.js";
import { allSucceeded, failed, problemsOf, succeeded, } from "./problems.js";
import { ConfigSchema } from "./schema.js";
import { selectSuites } from "./selection.js";
import { overrideProblems, reporterSelectionFor, runSettingsFor, } from "./settings.js";
import { resolveSuite } from "./suite.js";
import { containerCatalogueFor } from "./suite-container.js";
import { SuiteSubject } from "./suite-subject.js";
export * from "./resolved.js";
export { REPORTER_VARIABLE } from "./settings.js";
const isPluginError = (error) => error instanceof PluginLoadError ||
    error instanceof DuplicateRegistrationError;
function pluginErrorMessage(error) {
    if (isPluginError(error))
        return error.message;
    const reason = error instanceof Error ? error.message : String(error);
    return `plugin failed to load: ${reason}`;
}
async function pluginProblems(request, entry) {
    try {
        await loadPlugin({
            specifier: entry.specifier,
            configDir: request.loaded.dir,
            registrars: request.registries,
        });
        return [];
    }
    catch (error) {
        return [
            request.loaded.source.problemAt({
                path: ['plugins', entry.index],
                message: pluginErrorMessage(error),
            }),
        ];
    }
}
async function loadConfigPlugins(request, config) {
    const problems = [];
    for (const [index, specifier] of config.plugins.entries()) {
        problems.push(...(await pluginProblems(request, { specifier, index })));
    }
    return problems;
}
function resolveValidated(request, config) {
    const settings = runSettingsFor({ ...request, config: config });
    const containers = containerCatalogueFor({
        registries: request.registries,
        source: request.loaded.source,
        projectRoot: settings.projectRoot,
    }, config);
    if (!containers.ok)
        return failed(containers.problems);
    const shared = {
        registries: request.registries,
        source: request.loaded.source,
        settings: settings,
        containers: containers.value,
    };
    const usage = overrideProblems(request.overrides);
    const reporters = reporterSelectionFor({ ...request, config: config });
    const suites = allSucceeded(Object.entries(config.suites).map(([key, suite]) => resolveSuite(new SuiteSubject(key, suite, shared))));
    const selectable = Object.entries(config.suites).map(([key, suite]) => ({
        key: key,
        tags: suite.tags ?? [],
    }));
    const selection = selectSuites(selectable, request.overrides.selection);
    const problems = [
        ...problemsOf(reporters),
        ...problemsOf(suites),
        ...usage,
        ...problemsOf(selection),
    ];
    if (!reporters.ok)
        return failed(problems);
    if (!suites.ok)
        return failed(problems);
    if (!selection.ok)
        return failed(problems);
    if (usage.length > 0)
        return failed(problems);
    return succeeded({
        settings: settings,
        reporters: reporters.value,
        suites: suites.value.filter((suite) => selection.value.keys.has(suite.key)),
        scope: selection.value.scope,
    });
}
export async function resolveConfig(request) {
    const config = validateAgainst(ConfigSchema, request.loaded.data, {
        source: request.loaded.source,
        prefix: [],
    });
    if (!config.ok)
        return config;
    const pluginLoadProblems = await loadConfigPlugins(request, config.value);
    if (pluginLoadProblems.length > 0)
        return failed(pluginLoadProblems);
    return resolveValidated(request, config.value);
}
