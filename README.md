# tdeck

A stack-agnostic terminal dashboard for running test suites across languages and frameworks, enforcing coverage gates, surfacing warnings, and writing structured reports.

- **One dashboard for every stack:** built-in presets for Vitest, Jest, Playwright, cargo-nextest, pytest, Go (`gotestsum`), and PHPUnit, plus generic JUnit/LCOV/Cobertura support for any other runner.
- **Unified terminal UX:** live TTY panel with progress bars and height-aware collapsing, plain append-only output for pipes/screen readers, GitHub Actions annotations, and a versioned JSON report (`tdeck-report.json`).
- **One authority for coverage gates & warnings:** tdeck evaluates coverage gates itself, lists files below gate, and groups warnings by rule label.
- **Runs where your tests run:** any suite can run inside a container (`docker compose run`, `compose exec`, `docker run`, `docker exec`, or a plugin runtime). Report paths, env, progress, cancellation and failure locations work exactly as on the host.
- **Extensible by design:** six plugin registries (result adapters, coverage adapters, presets, reporters, warning detectors, container runtimes) using the exact same contracts as built-ins.

Requires **Node.js `>=22.18`** (ESM).

## Quick start

Install `tdeck` from npm as a dev dependency:

```bash
pnpm add -D tdeck
```

You can also install straight from a GitHub release tag with `pnpm add -D github:omega123456/tdeck#semver:^1.0.1`. `#semver:` resolves against the repository's version tags, so `pnpm update tdeck` picks up newer compatible releases. Pin an exact release with `#1.0.1` instead. Always install from a tag: release tags contain the prebuilt `dist/`, while branches such as `main` hold source only and will not install a working package.

Create a `tdeck.yml` (or `tdeck.yaml` / `tdeck.json`) in your project root:

```yaml
# yaml-language-server: $schema=./node_modules/tdeck/schema/config.json
suites:
  unit:
    preset: vitest
    coverage:
      gates:
        lines: 90
        functions: 90
        statements: 90
```

Run `tdeck`:

```bash
pnpm exec tdeck
```

### CLI flags

| Flag                  | Description                                                           |
| --------------------- | --------------------------------------------------------------------- |
| `--suite <name>`      | Run only the named suite (repeatable)                                 |
| `--tag <tag>`         | Run suites matching any given tag (repeatable)                        |
| `--exclude-tag <tag>` | Exclude suites with the given tag (repeatable)                        |
| `--concurrency <n>`   | Maximum suites to run in parallel                                     |
| `--bail`              | Stop after the first failed suite (`--no-bail` overrides config bail) |
| `--bail-after <n>`    | Stop after `n` failed suites (cannot be combined with `--bail`)       |
| `--no-coverage`       | Omit preset coverage wiring and skip coverage gate evaluation         |
| `--reporter <name>`   | Terminal reporter (`auto`, `live`, `plain`, `github`, or plugin name) |
| `--config <path>`     | Explicit config file path (overrides upward search)                   |
| `--help`              | Print usage and exit `0`                                              |
| `--version`           | Print package version and exit `0`                                    |

## Config reference

`tdeck` searches for `tdeck.yml`, `tdeck.yaml`, or `tdeck.json` starting in the current working directory and walking upward. Add the `yaml-language-server` directive on line 1 for editor validation and autocomplete:

```yaml
# yaml-language-server: $schema=./node_modules/tdeck/schema/config.json
title: myapp # optional; defaults to config directory name
outputDir: test-results # optional; resolved relative to config file
concurrency: 3 # optional; default 1
bail: 2 # optional: false | true (= 1) | positive integer
bailMode: cancel # optional: cancel (default) | wait
failOnWarnings: false # optional; default false
reporter: auto # optional: auto | live | plain | github | <plugin>
reporters: [slack-summary] # optional extra reporters stacked alongside terminal
plugins: [./tdeck-plugins/slack.ts]

suites:
  frontend:
    preset: vitest
    command: [pnpm, exec, vitest, run, --project, unit]
    coverage:
      gates: { lines: 90, functions: 90, statements: 90 }
    warnings:
      - label: React act(...) not wrapped
        pattern: "not wrapped in act\\("
      - detector: my-detector
        label: Slow tests
        options: { thresholdMs: 500 }
    tags: [unit]

  backend:
    preset: nextest
    cwd: src-tauri
    presetOptions:
      cargo: [rustup, run, stable, cargo]
      testArgs: [--features, test-utils, --no-default-features]
    before:
      - command: [node, scripts/prune-rust-coverage.mjs]
        cwd: ..
    coverage:
      gates: { lines: 90, functions: 90, regions: 80 }

  e2e:
    preset: playwright
    exclusive: true

  legacy:
    runner: Gradle
    command: [./gradlew, test]
    results: { format: junit, path: 'build/test-results/test/*.xml' }
    coverage:
      format: lcov
      path: build/reports/lcov.info
      gates: { lines: 70 }
    progress:
      regex: "(?<done>\\d+) tests completed"
      kind: count
    failureLocation: "at (?<file>[\\w/.]+\\.java):(?<line>\\d+)"
```

Key rules:

- **Coverage is opt-in.** Omit `coverage` to skip coverage entirely. Set `coverage: {}` on a preset suite to collect and display coverage with no gates.
- **Relative paths** inside a suite resolve against the suite's `cwd` (which defaults to the config file's directory). `before` step `cwd` resolves against the suite's `cwd`.
- **`command` form:** suites using an argument-injecting preset (all built-ins) must use an argument array if overriding `command`. String commands run through the platform shell and are valid when no argument-injecting preset is used.
- **`exclusive: true`** waits until all running suites finish, runs alone, and blocks later suites until it completes.
- **`after` steps** take the same forms as `before` steps and always run once the suite ends, whether it passed, failed or was interrupted. Use them for teardown. An `after` step that fails turns a passing suite into a failure; it never hides an earlier failure.
- **Per-suite logs** are written to `<outputDir>/logs/<key>.log`, with progress markers stripped.

More sample configurations live in `examples/` (`gitviewer.yml`, `python.yml`, `go.yml`, `php.yml`, `jest.yml`, `generic-junit.yml`, `containers.yml`, and `with-plugin.yml`).

## Containers

Give a suite a `container` and tdeck runs its test command inside that container. Everything else works as on the host: presets, report paths, coverage gates, live progress, env, Ctrl-C and failure locations. You do not map paths by hand. tdeck works out the host ↔ container mapping from the runtime (for example from `docker compose config`) and translates in both directions.

```yaml
container: node # optional default for every suite
containers:
  node: { runtime: compose, service: vitest }
  php: { runtime: compose, service: cli }
  browser: { runtime: compose, service: playwright, deps: true }

suites:
  js: { preset: vitest, container: node }
  php: { preset: phpunit, container: php }
  e2e:
    preset: playwright
    container: browser
    before:
      - { command: [composer, install], container: php }
      - [docker, compose, --profile, e2e, up, -d, --wait, app-e2e]
    after:
      - [docker, compose, --profile, e2e, stop, app-e2e]
  lint:
    command: [make, lint]
    container: false
    results: { format: junit, path: lint.xml }
```

- A suite's `container` is a name from `containers`, an inline definition, or `false` to opt out of the top-level default.
- Preset pre, main and post steps run in the suite's container. `before` and `after` steps run on the host unless they set `container: true` (the suite's container) or `container: <name>`.
- Every definition takes `runtime` plus that runtime's options. Two more keys work with any runtime:
  - `mounts: [{ host, container }]` adds or overrides path mappings. `host` is relative to the config file.
  - `passEnv` lists host variables to forward. The default is `[CI]`. Suite `env` and preset env (such as Playwright's JSON output path) are always forwarded, with host paths rewritten to container paths.

| Runtime        | Runs                                               | Options                                                                                                          | Path mapping from                   |
| -------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `compose`      | `docker compose run --rm` (one container per step) | `service`, `files`, `project`, `profiles`, `deps` (default `false` → `--no-deps`), `runArgs`, `engine`           | `docker compose config` bind mounts |
| `compose-exec` | `docker compose exec` into a running service       | `service`, `files`, `project`, `profiles`, `execArgs`, `engine`                                                  | `docker compose config` bind mounts |
| `docker`       | `docker run --rm <image>`                          | `image`, `mountAt` (default `/workspace`), `user` (`host` default, `image`, or a user spec), `runArgs`, `engine` | the project mounted at `mountAt`    |
| `docker-exec`  | `docker exec` into a running container             | `container`, `execArgs`, `engine`                                                                                | `docker inspect` bind mounts        |

How it works:

- **Paths:** absolute host paths in the step's arguments and env are rewritten to container paths. Absolute container paths found in reports (JUnit `file`, Cobertura `<source>`, Istanbul keys, Playwright `rootDir`, stack traces) are rewritten back, so failures show as `tests/FooTest.php:5`. Paths hidden inside the container by a named volume or tmpfs (such as a container-only `node_modules`) are never mapped.
- **Profiles:** `compose` adds `--profile` for the service and for every service it depends on. Set `profiles` to choose them yourself.
- **Runners:** a preset's package binary runs as `npx --no <binary>` inside the container, so the container's own install is used. tdeck copies its progress reporters into `<outputDir>/.tdeck/` so the container can load them.
- **Requirements:** the output directory and the suite `cwd` must be visible inside the container. tdeck stops with a clear message if they are not.
- **Cancellation:** Ctrl-C and bail send `TERM` to the container (`docker kill --signal TERM`). After 5 seconds tdeck force-removes it (`docker rm --force`). The `*-exec` runtimes signal the test process inside the running container. Nothing is left running, even for services without `init: true`.
- **Other engines:** set `engine: [podman]` (or any compatible CLI) on a definition.

## Presets

| Preset       | Base command                                                                      | Results format    | Coverage format    | Requirements & notes                                                                                                                         |
| ------------ | --------------------------------------------------------------------------------- | ----------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `vitest`     | Local `vitest run` from `node_modules`                                            | `junit`           | `istanbul-summary` | Requires `vitest` (and a coverage provider such as `@vitest/coverage-v8` when coverage is enabled).                                          |
| `jest`       | Local `jest` from `node_modules`                                                  | `jest-json`       | `istanbul-summary` | Requires `jest` installed in the project.                                                                                                    |
| `playwright` | Local `playwright test` from `node_modules`                                       | `playwright-json` | —                  | Requires `@playwright/test` installed in the project.                                                                                        |
| `nextest`    | Built from `presetOptions.cargo` (default `[cargo]`) and `presetOptions.testArgs` | `junit`           | `llvm-json`        | Requires `cargo-nextest` (and `cargo-llvm-cov` when coverage is enabled). `command` is not overridable. Ships a tool-config profile `tdeck`. |
| `pytest`     | `[pytest]`                                                                        | `junit`           | `cobertura`        | Requires `pytest` (and `pytest-cov` when coverage is enabled).                                                                               |
| `go`         | `[gotestsum, --, ./...]`                                                          | `junit`           | `go-coverprofile`  | Requires `gotestsum` on `PATH` and Go toolchain.                                                                                             |
| `phpunit`    | `[vendor/bin/phpunit]`                                                            | `junit`           | `cobertura`        | Requires PHPUnit (and Xdebug or PCOV when coverage is enabled).                                                                              |

Important notes:

- **Vitest and Jest coverage reporters:** when coverage is enabled, tdeck passes `--coverage.reporter=json-summary` (Vitest) or `--coverageReporters=json-summary` (Jest). Both flags replace any coverage reporters configured in your Vitest/Jest config file during tdeck runs.
- **Playwright artifacts folder:** tdeck passes `--output=<outputDir>/<suite>-artifacts` (for example `test-results/e2e-artifacts`), which replaces `outputDir` from your Playwright config during tdeck runs. Playwright empties its output folder when it starts, and its default folder is `test-results`, which is also tdeck's default `outputDir`. Without the override it would delete the other suites' logs, coverage and results.
- **`examples/gitviewer.yml` before step:** `scripts/prune-rust-coverage.mjs` referenced in `examples/gitviewer.yml` is a project-specific wrapper script from the GitViewer migration, not a file shipped by `tdeck`.
- **Execution-time resolution:** JS presets resolve runner binaries from the suite `cwd` only when a suite actually runs, so config validation and filtered runs do not require unselected runners to be installed.

## Adapters and metrics

### Result adapters

| Adapter           | Description                                                                                                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `junit`           | JUnit XML (`<testsuites>` or bare `<testsuite>` root). Supports glob paths (merged automatically). Reads failures, errors, skipped, flaky failures/errors, and `system-err`. |
| `playwright-json` | Playwright JSON reporter output. Supports glob paths. Reads spec/error locations, retries, and stderr output.                                                                |
| `jest-json`       | Jest `--json` output (`testResults[].assertionResults[]`). Maps `passed`, `failed`, and `pending`/`todo`/`disabled` (skipped).                                               |

### Coverage adapters

A coverage gate referencing a metric that the chosen adapter does not declare is rejected as a config error.

| Adapter            | Declared metrics                               |
| ------------------ | ---------------------------------------------- |
| `istanbul-summary` | `lines`, `functions`, `statements`, `branches` |
| `llvm-json`        | `lines`, `functions`, `regions`                |
| `cobertura`        | `lines`, `branches`                            |
| `lcov`             | `lines`, `functions`, `branches`               |
| `go-coverprofile`  | `statements`                                   |

## Progress marker protocol

Any runner can report live progress to `tdeck` without a custom plugin by setting `progress: marker` and printing JSON markers prefixed with `@@tdeck-progress ` on stdout:

```text
@@tdeck-progress {"done":12,"total":48}
@@tdeck-progress {"done":12,"total":48,"file":"src/math.test.ts"}
@@tdeck-progress {"done":12}
@@tdeck-progress {"phase":"building"}
```

- **Count form:** `{"done":N,"total":M}` renders a progress bar, percentage, and `N/M`. Omitting `total` renders `N done`. The optional `file` names the file that just finished; the bundled reporters send it as a path relative to the runner's working directory.
- **Phase form:** `{"phase":"text"}` displays the phase label until a count or percent reading arrives.
- Marker-only lines are omitted from `<outputDir>/logs/<key>.log`; markers embedded in mixed lines are stripped before logging.
- The bundled runner reporters are also exported at `tdeck/reporters/vitest`, `tdeck/reporters/jest`, and `tdeck/reporters/playwright`.

You can also use regex progress readers (`progress: { regex: "...", kind: "count" | "percent" }`) with named capture groups `done` (and optional `total`) or `percent`. Either kind may add an optional `file` group. The `pytest` preset uses it to capture the test file at the start of each progress line.

The `plain` reporter prints one line every time a suite's progress changes and drops identical repeats:

```text
unit (Vitest): 12/40, 28 left, src/math.test.ts
api (pytest): 37%, tests/test_orders.py
build (cargo): building
```

## Plugin authoring

A plugin is an ESM module listed under `plugins:` in `tdeck.yml`. Paths starting with `.` or `/` resolve relative to the config file; bare package names resolve by walking up `node_modules` from the config file's directory.

> **Note on TypeScript plugins:** Local project `.ts` plugin files work out of the box via Node 22.18+ native type stripping. Plugins published and installed as npm packages **must ship compiled JavaScript**, because Node does not strip types inside `node_modules`.

Import contract types and helpers from `tdeck`:

```ts
import {
  defineDetector,
  definePlugin,
  definePreset,
  NO_OPTIONS,
  argvCommand,
  type CoverageAdapter,
  type Reporter,
  type ResultAdapter,
} from 'tdeck';
import { number, strictObject } from 'valibot';

const myResultAdapter: ResultAdapter = {
  name: 'my-results',
  read: async ({ files }) => ({
    counts: { passed: files.length, failed: 0, flaky: 0, skipped: 0 },
    failures: [],
    outputs: [],
  }),
};

const myCoverageAdapter: CoverageAdapter = {
  name: 'my-coverage',
  metrics: ['lines'],
  read: async () => ({ totals: { lines: 100 }, files: [] }),
};

const myPreset = definePreset({
  name: 'my-runner',
  optionsSchema: NO_OPTIONS,
  commandOverridable: true,
  injectsReportArguments: false,
  resolve: () => ({
    command: argvCommand(['my-runner']),
    phase: 'running',
    reportOptions: [],
    passthroughArgs: [],
    env: {},
    preSteps: [],
    postSteps: [],
    defaults: {
      runner: 'MyRunner',
      results: null,
      coverage: null,
      progress: 'none',
      failureLocation: null,
    },
  }),
});

const myDetector = defineDetector({
  name: 'slow-tests',
  optionsSchema: strictObject({ thresholdMs: number() }),
  defaultLabel: 'Slow tests',
  detect: () => [],
});

const myReporter: Reporter = {
  runStarted: () => undefined,
  suiteStarted: () => undefined,
  suiteProgress: () => undefined,
  suiteFinished: () => undefined,
  runStopping: () => undefined,
  runFinished: async () => undefined,
  runAborted: () => undefined,
};

export default definePlugin((registrars) => {
  registrars.resultAdapters.register(myResultAdapter);
  registrars.coverageAdapters.register(myCoverageAdapter);
  registrars.presets.register(myPreset);
  registrars.detectors.register(myDetector);
  registrars.reporters.register({
    name: 'my-reporter',
    create: () => myReporter,
  });
});
```

### Container runtimes

A container runtime turns a container definition into commands. Options are validated by its `optionsSchema` (the keys `runtime`, `mounts` and `passEnv` are handled by tdeck). `prepare` runs once per tdeck run, when the first suite using the container starts. It returns the mounts it found and builds the host command for each step. Throw `ContainerSetupError` to fail the suite with a readable reason.

```ts
import {
  defineContainerRuntime,
  definePlugin,
  type ContainerTarget,
} from 'tdeck';
import { strictObject, string } from 'valibot';

const kubectl = defineContainerRuntime({
  name: 'kubectl',
  optionsSchema: strictObject({ pod: string() }),
  prepare: async ({ options, projectRoot }): Promise<ContainerTarget> => ({
    mounts: [{ host: projectRoot, container: '/srv/app' }],
    shadowed: [],
    command: (invocation) => ({
      argv: [
        'kubectl',
        'exec',
        options.pod,
        '--',
        'env',
        ...Object.entries(invocation.env).map(
          ([key, value]) => `${key}=${value}`,
        ),
        'sh',
        '-c',
        'cd "$0" && exec "$@"',
        invocation.workdir,
        ...invocation.argv,
      ],
      env: {},
    }),
    signal: () => null,
  }),
});

export default definePlugin((registrars) => {
  registrars.containerRuntimes.register(kubectl);
});
```

`invocation.argv`, `workdir` and `env` are already in container paths. `signal(invocation, 'TERM' | 'KILL')` returns a host command that stops the step, or `null` to fall back to signalling the host process. Result and coverage adapters receive `toHost(path)` in their context. Call it on every absolute path read from a report before resolving it against `cwd`; it returns host paths unchanged.

Name collisions with built-in or previously loaded plugin registrations are reported as config errors. Set `terminal: false` on a `ReporterDefinition` if a reporter is only meant for `reporters:` and should not be selectable as a terminal reporter. See `examples/with-plugin.yml` and `examples/plugins/custom-reporter.ts` for a complete working example.

## Reporters

`tdeck` always runs:

1. **Exactly one terminal reporter** (`live`, `plain`, `github`, or a registered plugin reporter).
2. **Any extra reporters** listed under `reporters:` in config (e.g. notifiers or custom exporters). If an extra reporter throws or rejects, `tdeck` logs a one-line notice to stderr without changing the verdict or exit code.
3. **The JSON report writer** (`<outputDir>/tdeck-report.json`), validated against `tdeck/schema/report.json`.

### Terminal reporter selection order

1. `--reporter <name>` CLI flag
2. `TDECK_REPORTER` environment variable (useful for setting `TDECK_REPORTER=plain` in your shell profile)
3. `reporter` field in `tdeck.yml`
4. `auto` detection:
   - `github` when `GITHUB_ACTIONS=true`
   - `plain` when stdout is not a TTY, `CI` is set, or `TERM=dumb`
   - `live` otherwise (falls back to `plain` automatically if terminal height is below 8 rows)

`NO_COLOR` is honoured automatically through Node's `util.styleText`.

## Exit codes

| Code  | Meaning                                                                                                          |
| ----- | ---------------------------------------------------------------------------------------------------------------- |
| `0`   | `PASSED` or `PASSED WITH WARNINGS` (when `failOnWarnings: false`)                                                |
| `1`   | `FAILED` or `FAILED ON WARNINGS` (when `failOnWarnings: true`)                                                   |
| `2`   | Config or usage error (no tests were run; no panel drawn)                                                        |
| `3`   | Unexpected internal error (one-line message to stderr; set `TDECK_DEBUG=1` to print the stack trace)             |
| `130` | `INTERRUPTED` (first `Ctrl-C` stops suites and writes summary + report; second `Ctrl-C` force-quits immediately) |

## GitHub Actions usage

Under GitHub Actions (`GITHUB_ACTIONS=true`), `tdeck` automatically selects the `github` reporter, emitting `::error` annotations for failures, `::warning` annotations for warnings, and full untruncated details inside `::group::Details`. Config and usage errors also emit `::error` lines to stdout alongside the stderr block.

```yaml
- name: Run test suites
  run: pnpm exec tdeck

- name: Upload test results
  if: always()
  uses: actions/upload-artifact@v4
  with:
    name: test-results
    path: test-results/
```

## Windows notes

- **Use argument arrays for commands:** array commands (`command: [node, scripts/check.mjs]`) spawn directly without a shell and behave identically on macOS, Linux, and Windows. String commands run through `cmd.exe` on Windows and are platform-dependent.
- **Process-tree cancellation:** on Windows, `tdeck` terminates suite process trees with `taskkill /pid <pid> /T` followed by `/T /F` after a 5,000 ms grace period.
- **Terminal glyphs:** legacy Windows consoles without `WT_SESSION` or `TERM_PROGRAM` automatically use the ASCII glyph fallback (`+`, `x`, `!`, `/`, `-`, `#`). Note that several Unicode glyphs (`▲`, `■`, `·`, `─`, `█`, `░`) have East Asian Ambiguous width and may occupy two cells in CJK-width terminals.

## Releasing

Run `pnpm release` on an up-to-date, clean `main`. The script:

1. asks for the bump (`major`, `minor`, `patch` or an exact `MAJOR.MINOR.PATCH`) and for the release notes;
2. writes the new `version` to `package.json` and the notes to `.github/release-notes.md`;
3. runs lint, format, typecheck and both test suites, restoring both files if anything fails;
4. after you confirm, commits `chore: bump version to <version>`, tags it with the bare version (no `v` prefix) and pushes `main` and the tag.

The tag starts the `Release` workflow, which checks that the tag matches `package.json`, runs every check again, moves the tag onto a commit that adds the built `dist/`, stages the npm release through npm trusted publishing (no token is stored in the repository), and publishes a GitHub release from `.github/release-notes.md`. The tag is installable as soon as the workflow finishes. The npm version goes live once a maintainer approves it with 2FA, either under Staged Packages on npmjs.com or with `npm stage approve <stage-id>` (`npm stage list tdeck` shows pending ids).

`package.json` must not declare lifecycle scripts (`prepare`, `prepack`, `postinstall` and similar): pnpm refuses to run them for git-hosted packages, and the install fails. `tests/dist/package.test.ts` enforces this.

## License

MIT
