import { parseArgs } from 'node:util';
import { didYouMean, failed, problemsOf, succeeded, usageProblem, } from "../config/problems.js";
import { Flag, overrideProblems } from "../config/settings.js";
export const CliActionKind = {
    help: 'help',
    version: 'version',
    run: 'run',
};
const FLAG_OPTIONS = {
    suite: { type: 'string', multiple: true },
    tag: { type: 'string', multiple: true },
    'exclude-tag': { type: 'string', multiple: true },
    concurrency: { type: 'string' },
    bail: { type: 'boolean' },
    'bail-after': { type: 'string' },
    coverage: { type: 'boolean' },
    reporter: { type: 'string' },
    config: { type: 'string' },
    help: { type: 'boolean' },
    version: { type: 'boolean' },
};
const KNOWN_FLAGS = [
    '--suite',
    '--tag',
    '--exclude-tag',
    '--concurrency',
    '--bail',
    '--no-bail',
    '--bail-after',
    '--coverage',
    '--no-coverage',
    '--reporter',
    '--config',
    '--help',
    '--version',
];
const WHOLE_NUMBER = /^\d+$/;
const UNKNOWN_OPTION = /^Unknown option '(?<flag>[^']+)'/;
const OPTION_VALUE_ERROR = /^Option '(?<flag>--[a-z-]+)(?: [^']*)?'/;
export const USAGE_TEXT = [
    'Usage: tdeck [options]',
    '',
    'Options:',
    '  --suite <name>        Run only the named suite (repeatable)',
    '  --tag <tag>           Run suites matching any given tag (repeatable)',
    '  --exclude-tag <tag>   Exclude suites with the given tag (repeatable)',
    '  --concurrency <n>     Maximum suites to run in parallel',
    '  --bail                Stop after the first failed suite (--no-bail disables)',
    '  --bail-after <n>      Stop after n failed suites',
    '  --no-coverage         Disable coverage collection and gates',
    '  --reporter <name>     Terminal reporter (auto, live, plain, github, or plugin)',
    '  --config <path>       Path to tdeck config file',
    '  --help                Print this help message and exit',
    '  --version             Print the tdeck version and exit',
    '',
    'Environment:',
    '  TDECK_REPORTER        Terminal reporter override (below --reporter)',
    '  TDECK_DEBUG=1         Print stack traces on unexpected internal errors',
    '',
].join('\n');
function parseErrorProblem(error) {
    const message = error instanceof Error ? error.message : String(error);
    const unknownFlag = UNKNOWN_OPTION.exec(message)?.groups?.flag;
    if (unknownFlag !== undefined) {
        return usageProblem({
            flag: unknownFlag,
            message: `unknown option "${unknownFlag}"`,
            suggestion: didYouMean(unknownFlag, KNOWN_FLAGS),
        });
    }
    const valueFlag = OPTION_VALUE_ERROR.exec(message)?.groups?.flag;
    if (valueFlag !== undefined) {
        return usageProblem({ flag: valueFlag, message: message });
    }
    return usageProblem({ flag: '', message: message });
}
function parsePositiveInteger(flag, raw) {
    if (raw === undefined)
        return succeeded(null);
    const parsed = Number(raw);
    const valid = WHOLE_NUMBER.test(raw) && Number.isSafeInteger(parsed) && parsed >= 1;
    if (valid)
        return succeeded(parsed);
    return failed([
        usageProblem({
            flag: flag,
            message: `expected a whole number of at least 1, got "${raw}"`,
        }),
    ]);
}
function positionalProblems(positionals) {
    return positionals.map((argument) => usageProblem({
        flag: argument,
        message: `unexpected argument "${argument}"`,
    }));
}
const parseRawArgs = (argv) => parseArgs({
    args: [...argv],
    options: FLAG_OPTIONS,
    strict: true,
    allowPositionals: true,
    allowNegative: true,
});
function rawParse(argv) {
    try {
        return succeeded(parseRawArgs(argv));
    }
    catch (error) {
        return failed([parseErrorProblem(error)]);
    }
}
function overridesFrom(values, concurrency, bailAfter) {
    return {
        selection: {
            suites: values.suite ?? [],
            tags: values.tag ?? [],
            excludeTags: values['exclude-tag'] ?? [],
        },
        concurrency: concurrency.ok ? concurrency.value : null,
        bail: values.bail ?? null,
        bailAfter: bailAfter.ok ? bailAfter.value : null,
        coverage: values.coverage ?? true,
        reporter: values.reporter ?? null,
    };
}
function buildRunAction(values, positionals) {
    const concurrency = parsePositiveInteger(Flag.concurrency, values.concurrency);
    const bailAfter = parsePositiveInteger(Flag.bailAfter, values['bail-after']);
    const overrides = overridesFrom(values, concurrency, bailAfter);
    const problems = [
        ...positionalProblems(positionals),
        ...problemsOf(concurrency),
        ...problemsOf(bailAfter),
        ...overrideProblems(overrides),
    ];
    if (problems.length > 0)
        return failed(problems);
    return succeeded({
        kind: CliActionKind.run,
        configPath: values.config ?? null,
        overrides: overrides,
    });
}
export function parseFlags(argv) {
    const parsed = rawParse(argv);
    if (!parsed.ok)
        return parsed;
    const { values, positionals } = parsed.value;
    if (values.help === true)
        return succeeded({ kind: CliActionKind.help });
    if (values.version === true)
        return succeeded({ kind: CliActionKind.version });
    return buildRunAction(values, positionals);
}
