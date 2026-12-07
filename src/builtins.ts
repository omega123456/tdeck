import { coberturaAdapter } from './adapters/coverage/cobertura.ts';
import { goCoverprofileAdapter } from './adapters/coverage/go-coverprofile.ts';
import { istanbulSummaryAdapter } from './adapters/coverage/istanbul-summary.ts';
import { lcovAdapter } from './adapters/coverage/lcov.ts';
import { llvmJsonAdapter } from './adapters/coverage/llvm-json.ts';
import { jestJsonAdapter } from './adapters/results/jest-json.ts';
import { junitAdapter } from './adapters/results/junit.ts';
import { playwrightJsonAdapter } from './adapters/results/playwright-json.ts';
import { composeExecRuntime } from './containers/runtimes/compose-exec.ts';
import { composeRuntime } from './containers/runtimes/compose.ts';
import { dockerExecRuntime } from './containers/runtimes/docker-exec.ts';
import { dockerRunRuntime } from './containers/runtimes/docker-run.ts';
import { definePlugin, type Plugin } from './plugins/contracts.ts';
import { Registries } from './plugins/registry.ts';
import { goPreset } from './presets/go.ts';
import { jestPreset } from './presets/jest.ts';
import { nextestPreset } from './presets/nextest.ts';
import { phpunitPreset } from './presets/phpunit.ts';
import { playwrightPreset } from './presets/playwright.ts';
import { pytestPreset } from './presets/pytest.ts';
import { vitestPreset } from './presets/vitest.ts';
import { githubReporter } from './reporters/github.ts';
import { jsonReportReporter } from './reporters/json-report.ts';
import { liveReporter } from './reporters/live.ts';
import { plainReporter } from './reporters/plain.ts';
import { regexDetector } from './warnings/regex-detector.ts';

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

export const builtinsPlugin: Plugin = definePlugin((registrars) => {
  BUILTIN_RESULT_ADAPTERS.forEach((adapter) =>
    registrars.resultAdapters.register(adapter),
  );
  BUILTIN_COVERAGE_ADAPTERS.forEach((adapter) =>
    registrars.coverageAdapters.register(adapter),
  );
  BUILTIN_PRESETS.forEach((preset) => registrars.presets.register(preset));
  BUILTIN_REPORTERS.forEach((reporter) =>
    registrars.reporters.register(reporter),
  );
  BUILTIN_DETECTORS.forEach((detector) =>
    registrars.detectors.register(detector),
  );
  BUILTIN_CONTAINER_RUNTIMES.forEach((runtime) =>
    registrars.containerRuntimes.register(runtime),
  );
});

export function createBuiltinRegistries(): Registries {
  const registries = new Registries();
  void builtinsPlugin(registries);
  return registries;
}
