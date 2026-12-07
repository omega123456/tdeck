import { parse, strictObject, } from 'valibot';
export const NO_OPTIONS = strictObject({});
export const REGEX_DETECTOR = 'regex';
export const CommandKind = {
    argv: 'argv',
    shell: 'shell',
    packageBinary: 'package-binary',
};
export const argvCommand = (argv) => ({
    kind: CommandKind.argv,
    argv: argv,
});
export const shellCommand = (line) => ({
    kind: CommandKind.shell,
    line: line,
});
export const packageBinaryCommand = (binary) => ({
    kind: CommandKind.packageBinary,
    packageName: binary.packageName,
    binary: binary.binary,
    args: binary.args,
});
export const definePreset = (definition) => ({
    name: definition.name,
    optionsSchema: definition.optionsSchema,
    commandOverridable: definition.commandOverridable,
    injectsReportArguments: definition.injectsReportArguments,
    resolve: (context) => definition.resolve({
        ...context,
        options: parse(definition.optionsSchema, context.options),
    }),
});
export const defineDetector = (definition) => ({
    name: definition.name,
    optionsSchema: definition.optionsSchema,
    defaultLabel: definition.defaultLabel,
    detect: (context) => definition.detect({
        ...context,
        options: parse(definition.optionsSchema, context.options),
    }),
});
export const Charset = {
    unicode: 'unicode',
    ascii: 'ascii',
};
export const StopReason = {
    bail: 'bail',
    interrupt: 'interrupt',
};
export const definePlugin = (plugin) => plugin;
