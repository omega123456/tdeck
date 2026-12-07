import path from 'node:path';
import { argvCommand, CommandKind, } from "../plugins/contracts.js";
import { placeReportArguments } from "../presets/arguments.js";
import { failed, problemsOf, succeeded, allSucceeded, } from "./problems.js";
import { StepRole, } from "./resolved.js";
import { stepContainerFor } from "./suite-container.js";
import { BasisKind, toStepCommand, } from "./suite-basis.js";
export const DEFAULT_PHASE = 'running';
export const AFTER_PHASE = 'cleaning up';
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
function lifecycleStepSpec(step) {
    if (typeof step === 'string') {
        return { command: step, cwd: CURRENT_DIR, container: undefined };
    }
    if (Array.isArray(step)) {
        return { command: step, cwd: CURRENT_DIR, container: undefined };
    }
    return {
        command: step.command,
        cwd: step.cwd ?? CURRENT_DIR,
        container: step.container,
    };
}
const BEFORE_STEPS = {
    key: 'before',
    role: StepRole.before,
    phase: DEFAULT_PHASE,
    runsAfterMainFailure: false,
};
const AFTER_STEPS = {
    key: 'after',
    role: StepRole.after,
    phase: AFTER_PHASE,
    runsAfterMainFailure: true,
};
function lifecycleStep(subject, suiteContainer, entry) {
    const spec = lifecycleStepSpec(entry.step);
    const container = stepContainerFor(subject.containerScope, {
        placement: spec.container,
        suiteContainer: suiteContainer,
        path: subject.path([entry.kind.key, entry.index, 'container']),
        catalogue: subject.shared.containers,
    });
    if (!container.ok)
        return container;
    return succeeded({
        role: entry.kind.role,
        command: toStepCommand(spec.command),
        cwd: subject.resolvePath(spec.cwd),
        env: userEnv(subject),
        phase: entry.kind.phase,
        runsAfterMainFailure: entry.kind.runsAfterMainFailure,
        container: container.value,
    });
}
const lifecycleSteps = (subject, suiteContainer, kind) => allSucceeded((subject.config[kind.key] ?? []).map((step, index) => lifecycleStep(subject, suiteContainer, {
    kind: kind,
    step: step,
    index: index,
})));
class PresetStepBuilder {
    #cwd;
    #env;
    #container;
    constructor(subject, planned) {
        this.#cwd = subject.cwd;
        this.#env = { ...planned.resolution.env, ...userEnv(subject) };
        this.#container = planned.container;
    }
    step(spec) {
        return {
            role: spec.role,
            command: spec.command,
            cwd: this.#cwd,
            env: this.#env,
            phase: spec.phase,
            runsAfterMainFailure: spec.runsAfterMainFailure,
            container: this.#container,
        };
    }
}
function presetSteps(subject, plan, container) {
    const resolution = plan.resolution;
    const builder = new PresetStepBuilder(subject, {
        resolution: resolution,
        container: container,
    });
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
const commandStep = (subject, plan, container) => ({
    role: StepRole.main,
    command: plan.command,
    cwd: subject.cwd,
    env: userEnv(subject),
    phase: DEFAULT_PHASE,
    runsAfterMainFailure: false,
    container: container,
});
const mainSteps = (subject, plan, container) => plan.kind === BasisKind.preset
    ? presetSteps(subject, plan, container)
    : [commandStep(subject, plan, container)];
export function stepsFor(subject, request) {
    const before = lifecycleSteps(subject, request.container, BEFORE_STEPS);
    const after = lifecycleSteps(subject, request.container, AFTER_STEPS);
    if (!before.ok)
        return failed([...before.problems, ...problemsOf(after)]);
    if (!after.ok)
        return after;
    return succeeded([
        ...before.value,
        ...mainSteps(subject, request.plan, request.container),
        ...after.value,
    ]);
}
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
