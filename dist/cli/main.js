import { readFileSync } from 'node:fs';
import { looseObject, parse, string } from 'valibot';
import { createBuiltinRegistries } from "../builtins.js";
import { discoverConfig } from "../config/discover.js";
import { loadConfig } from "../config/load.js";
import { REPORTER_VARIABLE, resolveConfig, } from "../config/resolve.js";
import { inLineOrder } from "../config/problems.js";
import { verdictOf } from "../model/verdict.js";
import { chooseReporters } from "../reporters/choose.js";
import { CONFIG_ERROR_EXIT_CODE, presentConfigErrors, } from "../reporters/view/config-errors.js";
import { runSuites } from "../run/scheduler.js";
import { CliActionKind, parseFlags, USAGE_TEXT, } from "./flags.js";
export const OK_EXIT_CODE = 0;
export const INTERNAL_ERROR_EXIT_CODE = 3;
const DEBUG_VARIABLE = 'TDECK_DEBUG';
const DEBUG_ENABLED = '1';
const PACKAGE_JSON_URL = new URL('../../package.json', import.meta.url);
const PackageSchema = looseObject({ version: string() });
const packageVersion = () => parse(PackageSchema, JSON.parse(readFileSync(PACKAGE_JSON_URL, 'utf8')))
    .version;
const reporterEnvValue = (env) => {
    const value = env[REPORTER_VARIABLE];
    if (value === undefined || value.length === 0)
        return null;
    return value;
};
function reportProblems(problems, options) {
    presentConfigErrors({
        problems: inLineOrder(problems),
        cwd: options.cwd,
        stdout: options.stdout,
        stderr: options.stderr,
        env: options.env,
        platform: options.platform,
    });
    return CONFIG_ERROR_EXIT_CODE;
}
const singleLine = (text) => text.split(/\r?\n/, 1)[0] ?? text;
function writeInternalError(error, options) {
    const message = error instanceof Error
        ? singleLine(error.message)
        : singleLine(String(error));
    options.stderr.write(`tdeck: internal error: ${message}\n`);
    const debug = options.env[DEBUG_VARIABLE] === DEBUG_ENABLED;
    if (!debug)
        return;
    if (error instanceof Error && error.stack !== undefined) {
        options.stderr.write(`${error.stack}\n`);
    }
}
async function loadAndResolve(options, action, registries) {
    const discovered = discoverConfig({
        cwd: options.cwd,
        explicitPath: action.configPath,
    });
    if (!discovered.ok)
        return discovered;
    const loaded = loadConfig(discovered.value);
    if (!loaded.ok)
        return loaded;
    return resolveConfig({
        loaded: loaded.value,
        registries: registries,
        overrides: action.overrides,
        reporterVariable: reporterEnvValue(options.env),
    });
}
async function executeRun(options, config, registries) {
    const toolVersion = options.toolVersion ?? packageVersion();
    const chosen = chooseReporters({
        selection: config.reporters,
        registry: registries.reporters,
        platform: options.platform,
        context: {
            stdout: options.stdout,
            stderr: options.stderr,
            outputDir: config.settings.outputDir,
            projectRoot: config.settings.projectRoot,
            env: options.env,
            title: config.settings.title,
            failOnWarnings: config.settings.failOnWarnings,
            toolVersion: toolVersion,
        },
    });
    const run = await runSuites({
        config: config,
        reporters: chosen,
        interrupts: { source: options.signalSource, exit: options.exit },
        platform: options.platform,
        now: options.now,
    });
    return verdictOf(run, config.settings.failOnWarnings).exitCode;
}
async function runCli(options) {
    const registries = options.registries ?? createBuiltinRegistries();
    const parsed = parseFlags(options.argv);
    if (!parsed.ok)
        return reportProblems(parsed.problems, options);
    const action = parsed.value;
    if (action.kind === CliActionKind.help) {
        options.stdout.write(USAGE_TEXT);
        return OK_EXIT_CODE;
    }
    if (action.kind === CliActionKind.version) {
        const toolVersion = options.toolVersion ?? packageVersion();
        options.stdout.write(`${toolVersion}\n`);
        return OK_EXIT_CODE;
    }
    const resolved = await loadAndResolve(options, action, registries);
    if (!resolved.ok)
        return reportProblems(resolved.problems, options);
    return executeRun(options, resolved.value, registries);
}
export async function main(options) {
    try {
        return await runCli(options);
    }
    catch (error) {
        writeInternalError(error, options);
        return INTERNAL_ERROR_EXIT_CODE;
    }
}
