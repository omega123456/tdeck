import path from 'node:path';
import { argvCommand, CommandKind, } from "../plugins/contracts.js";
import { placeReportArguments } from "../presets/arguments.js";
import { StepRole } from "./resolved.js";
import { BasisKind, toStepCommand, } from "./suite-basis.js";
export const DEFAULT_PHASE = 'running';
const CURRENT_DIR = '.';
const WORD_SEPARATOR = /\s+/;
export function planFor(subject, basis) {
    if (basis.kind === BasisKind.command)
        return basis;
    const settings = subject.shared.settings;
    const resolution = basis.preset.resolve({
        suiteKey: subject.key,
        cwd: subject.cwd,
        outputDir: settings.outputDir,
        projectRoot: settings.projectRoot,
        coverage: subject.coverageOn,
        options: basis.options,
    });
    return {
        kind: BasisKind.preset,
        override: basis.override,
        resolution: resolution,
    };
}
export const defaultsOf = (plan) => plan.kind === BasisKind.preset ? plan.resolution.defaults : null;
function withReportArguments(command, resolution) {
    const report = {
        options: resolution.reportOptions,
        passthrough: resolution.passthroughArgs,
    };
    if (command.kind === CommandKind.shell)
        return command;
    if (command.kind === CommandKind.argv) {
        return argvCommand(placeReportArguments(command.argv, report));
    }
    return { ...command, args: placeReportArguments(command.args, report) };
}
const userEnv = (subject) => subject.config.env ?? {};
function beforeStepSpec(step) {
    if (typeof step === 'string')
        return { command: step, cwd: CURRENT_DIR };
    if (Array.isArray(step))
        return { command: step, cwd: CURRENT_DIR };
    return { command: step.command, cwd: step.cwd ?? CURRENT_DIR };
}
function beforeStep(subject, step) {
    const spec = beforeStepSpec(step);
    return {
        role: StepRole.before,
        command: toStepCommand(spec.command),
        cwd: subject.resolvePath(spec.cwd),
        env: userEnv(subject),
        phase: DEFAULT_PHASE,
        runsAfterMainFailure: false,
    };
}
const beforeSteps = (subject) => (subject.config.before ?? []).map((step) => beforeStep(subject, step));
class PresetStepBuilder {
    #cwd;
    #env;
    constructor(subject, resolution) {
        this.#cwd = subject.cwd;
        this.#env = { ...resolution.env, ...userEnv(subject) };
    }
    step(spec) {
        return {
            role: spec.role,
            command: spec.command,
            cwd: this.#cwd,
            env: this.#env,
            phase: spec.phase,
            runsAfterMainFailure: spec.runsAfterMainFailure,
        };
    }
}
function presetSteps(subject, plan) {
    const resolution = plan.resolution;
    const builder = new PresetStepBuilder(subject, resolution);
    const baseCommand = plan.override ?? resolution.command;
    const preSteps = resolution.preSteps.map((step) => builder.step({ ...step, role: StepRole.pre, runsAfterMainFailure: false }));
    const mainStep = builder.step({
        role: StepRole.main,
        command: withReportArguments(baseCommand, resolution),
        phase: resolution.phase,
        runsAfterMainFailure: false,
    });
    const postSteps = resolution.postSteps.map((step) => builder.step({ ...step, role: StepRole.post }));
    return [...preSteps, mainStep, ...postSteps];
}
const commandStep = (subject, plan) => ({
    role: StepRole.main,
    command: plan.command,
    cwd: subject.cwd,
    env: userEnv(subject),
    phase: DEFAULT_PHASE,
    runsAfterMainFailure: false,
});
export const stepsFor = (subject, plan) => [
    ...beforeSteps(subject),
    ...(plan.kind === BasisKind.preset
        ? presetSteps(subject, plan)
        : [commandStep(subject, plan)]),
];
function commandName(command) {
    if (command.kind === CommandKind.packageBinary)
        return command.binary;
    if (command.kind === CommandKind.argv)
        return path.basename(command.argv[0]);
    const [firstWord] = command.line.trim().split(WORD_SEPARATOR);
    return path.basename(firstWord);
}
export function runnerLabel(subject, plan) {
    const configured = subject.config.runner;
    if (configured !== undefined)
        return configured;
    if (plan.kind === BasisKind.preset)
        return plan.resolution.defaults.runner;
    return commandName(plan.command);
}
