import { coberturaAdapter } from "./adapters/coverage/cobertura.js";
import { goCoverprofileAdapter } from "./adapters/coverage/go-coverprofile.js";
import { istanbulSummaryAdapter } from "./adapters/coverage/istanbul-summary.js";
import { lcovAdapter } from "./adapters/coverage/lcov.js";
import { llvmJsonAdapter } from "./adapters/coverage/llvm-json.js";
import { jestJsonAdapter } from "./adapters/results/jest-json.js";
import { junitAdapter } from "./adapters/results/junit.js";
import { playwrightJsonAdapter } from "./adapters/results/playwright-json.js";
import { composeExecRuntime } from "./containers/runtimes/compose-exec.js";
import { composeRuntime } from "./containers/runtimes/compose.js";
import { dockerExecRuntime } from "./containers/runtimes/docker-exec.js";
import { dockerRunRuntime } from "./containers/runtimes/docker-run.js";
import { definePlugin } from "./plugins/contracts.js";
import { Registries } from "./plugins/registry.js";
import { goPreset } from "./presets/go.js";
import { jestPreset } from "./presets/jest.js";
import { nextestPreset } from "./presets/nextest.js";
import { phpunitPreset } from "./presets/phpunit.js";
import { playwrightPreset } from "./presets/playwright.js";
import { pytestPreset } from "./presets/pytest.js";
import { vitestPreset } from "./presets/vitest.js";
import { githubReporter } from "./reporters/github.js";
import { jsonReportReporter } from "./reporters/json-report.js";
import { liveReporter } from "./reporters/live.js";
import { plainReporter } from "./reporters/plain.js";
import { regexDetector } from "./warnings/regex-detector.js";
const BUILTIN_RESULT_ADAPTERS = [
    junitAdapter,
    playwrightJsonAdapter,
    jestJsonAdapter,
];
const BUILTIN_COVERAGE_ADAPTERS = [
    istanbulSummaryAdapter,
    llvmJsonAdapter,
    coberturaAdapter,
    lcovAdapter,
    goCoverprofileAdapter,
];
const BUILTIN_PRESETS = [
    vitestPreset,
    jestPreset,
    playwrightPreset,
    nextestPreset,
    pytestPreset,
    goPreset,
    phpunitPreset,
];
const BUILTIN_REPORTERS = [
    liveReporter,
    plainReporter,
    githubReporter,
    jsonReportReporter,
];
const BUILTIN_DETECTORS = [regexDetector];
const BUILTIN_CONTAINER_RUNTIMES = [
    composeRuntime,
    composeExecRuntime,
    dockerRunRuntime,
    dockerExecRuntime,
];
export const builtinsPlugin = definePlugin((registrars) => {
    BUILTIN_RESULT_ADAPTERS.forEach((adapter) => registrars.resultAdapters.register(adapter));
    BUILTIN_COVERAGE_ADAPTERS.forEach((adapter) => registrars.coverageAdapters.register(adapter));
    BUILTIN_PRESETS.forEach((preset) => registrars.presets.register(preset));
    BUILTIN_REPORTERS.forEach((reporter) => registrars.reporters.register(reporter));
    BUILTIN_DETECTORS.forEach((detector) => registrars.detectors.register(detector));
    BUILTIN_CONTAINER_RUNTIMES.forEach((runtime) => registrars.containerRuntimes.register(runtime));
});
export function createBuiltinRegistries() {
    const registries = new Registries();
    void builtinsPlugin(registries);
    return registries;
}
