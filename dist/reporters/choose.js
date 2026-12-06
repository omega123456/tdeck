import { AUTO_REPORTER } from "../config/schema.js";
import { GITHUB_REPORTER } from "./github.js";
import { JSON_REPORT_REPORTER, jsonReportReporter } from "./json-report.js";
import { LIVE_REPORTER } from "./live.js";
import { PLAIN_REPORTER } from "./plain.js";
import { charsetFor } from "./view/glyphs.js";
const DEFAULT_COLUMNS = 80;
const DEFAULT_ROWS = 24;
const GITHUB_ACTIONS_TRUE = 'true';
const DUMB_TERM = 'dumb';
const isSet = (value) => value !== undefined && value.length > 0;
export function autoReporterName({ stdout, env }) {
    if (env.GITHUB_ACTIONS === GITHUB_ACTIONS_TRUE)
        return GITHUB_REPORTER;
    if (stdout.isTTY !== true)
        return PLAIN_REPORTER;
    if (isSet(env.CI))
        return PLAIN_REPORTER;
    if (env.TERM === DUMB_TERM)
        return PLAIN_REPORTER;
    return LIVE_REPORTER;
}
function terminalContextFor(request) {
    return {
        charset: charsetFor(request.context.env, request.platform),
        size: () => ({
            columns: request.context.stdout.columns ?? DEFAULT_COLUMNS,
            rows: request.context.stdout.rows ?? DEFAULT_ROWS,
        }),
    };
}
function lookupReporter(registry, name) {
    const definition = registry.get(name);
    if (definition === undefined) {
        throw new Error(`reporter "${name}" is not registered`);
    }
    return definition;
}
function createJsonExtra(registry, context) {
    const definition = registry.get(JSON_REPORT_REPORTER) ?? jsonReportReporter;
    return { name: JSON_REPORT_REPORTER, reporter: definition.create(context) };
}
export function chooseReporters(request) {
    const terminalName = request.selection.terminal === AUTO_REPORTER
        ? autoReporterName({
            stdout: request.context.stdout,
            env: request.context.env,
        })
        : request.selection.terminal;
    const terminalDefinition = lookupReporter(request.registry, terminalName);
    const terminalContext = {
        ...request.context,
        terminal: terminalContextFor(request),
    };
    const extraContext = { ...request.context, terminal: null };
    const extraNames = request.selection.extras.filter((name) => name !== JSON_REPORT_REPORTER);
    const extras = [
        ...extraNames.map((name) => ({
            name: name,
            reporter: lookupReporter(request.registry, name).create(extraContext),
        })),
        createJsonExtra(request.registry, extraContext),
    ];
    return {
        terminalName: terminalName,
        terminal: terminalDefinition.create(terminalContext),
        extras: extras,
        stderr: request.context.stderr,
    };
}
