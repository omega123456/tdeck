# CLAUDE.md

## Project Overview

`tdeck` is a stack-agnostic terminal dashboard for running heterogeneous test suites (Vitest, Jest, Playwright, cargo-nextest, pytest, Go, PHPUnit, or any custom JUnit/LCOV runner), on the host or inside containers, evaluating coverage gates, detecting warnings, and emitting live TTY panels, plain logs, GitHub Actions annotations, and a versioned JSON report.

- Runtime: Node `>=22.18` (ESM only, native TypeScript type stripping).
- Package manager: `pnpm`.
- Extraction plan (local, gitignored): `.agent/plans/2026-12-06_tdeck_extraction_plan.md`.

## Commands

| Command              | Purpose                                                                            |
| -------------------- | ---------------------------------------------------------------------------------- |
| `pnpm build`         | Compile `src/` to `dist/` with `.d.ts` declarations (`tsc -p tsconfig.build.json`) |
| `pnpm typecheck`     | Typecheck `src/`, `tests/`, `scripts/`, and `examples/` without emitting           |
| `pnpm lint`          | Run ESLint with project convention rules and `local/no-comments`                   |
| `pnpm format`        | Verify Prettier formatting (`npx prettier --write .` to fix)                       |
| `pnpm test`          | Run source-level unit and in-process e2e tests (no build required)                 |
| `pnpm test:coverage` | Run source-level tests with v8 coverage (`coverage/coverage-summary.json`)         |
| `pnpm test:dist`     | Build `dist/` and run built-bin smoke and `pnpm pack --dry-run` tests              |
| `pnpm schemas`       | Regenerate `schema/config.json` and `schema/report.json` from valibot schemas      |
| `pnpm tdeck`         | Dogfood run: execute tdeck's own Vitest suite through the built CLI                |

## Architecture

`tdeck` is structured as a pipeline around six pluggable registries (built-ins register through the exact same plugin path as user plugins in `src/builtins.ts`):

- `src/model/`: immutable domain types and pure functions (counts, failures, warnings, coverage gates, suite states, verdicts, run results, progress readings).
- `src/plugins/`: six contracts (`ResultAdapter`, `CoverageAdapter`, `Preset`, `ReporterDefinition`, `WarningDetector` in `contracts.ts`, `ContainerRuntime` in `container-contracts.ts`), registries, and plugin loader.
- `src/config/`: config discovery (`tdeck.yml` / `tdeck.yaml` / `tdeck.json`), YAML/JSON loader with source line numbers, valibot schema, problem collection with did-you-mean suggestions, and suite/CLI resolution.
- `src/adapters/`: result adapters (`junit`, `playwright-json`, `jest-json`) and coverage adapters (`istanbul-summary`, `llvm-json`, `cobertura`, `lcov`, `go-coverprofile`).
- `src/warnings/`: built-in `regex` warning detector.
- `src/presets/` & `src/runner-reporters/`: seven built-in presets (`vitest`, `jest`, `playwright`, `nextest`, `pytest`, `go`, `phpunit`) and bundled progress reporters.
- `src/progress/`: `@@tdeck-progress` marker protocol and named-group regex readers.
- `src/containers/`: container support: `PathMap` (host ↔ container path translation), per-run `ContainerSessions` (memoized discovery, runner-reporter staging into `<outputDir>/.tdeck/`), step invocations, and the built-in runtimes (`compose`, `compose-exec`, `docker`, `docker-exec`) in `runtimes/`.
- `src/run/`: process-group spawning, host/container step launching (`step-launch.ts`), `after` steps, platform-specific process-tree termination, per-suite logs, suite executor, concurrency/exclusive/bail scheduler, and two-stage SIGINT handler.
- `src/reporters/`: `live`, `plain`, `github`, `json-report`, reporter selection, and view helpers (`panel`, `summary`, `config-errors`).
- `src/cli/`: flag parsing (`flags.ts`), injectable CLI runner (`main.ts`), and thin bin entrypoint (`index.ts`).

## Code Conventions

Enforced mechanically by `eslint.config.js` (no lint suppressions, no coverage exclusions):

- **Zero comments** in linted `.ts`/`.js` files (`local/no-comments: error`; the `#!/usr/bin/env node` shebang is permitted).
- **No `else` or `else if`**, **no `switch`** (use lookup tables), **no `!` non-null assertions**, **no non-`const` type assertions (`as`)**.
- `max-depth: 2`, `max-lines-per-function: 60`, `max-lines: 400`, `complexity: 10`, `max-params: 3`, `no-nested-ternary`, `object-shorthand: consistent`, `id-length: min 2`, `@typescript-eslint/no-magic-numbers`.
- Use `date-fns` for all duration formatting and calculations.
- Relative imports use `.ts` specifiers with erasable TypeScript syntax (`verbatimModuleSyntax`, `erasableSyntaxOnly`).
- Tests live exclusively under `tests/` and use top-level `test(...)` calls (no nested `describe` blocks).
- Coverage gate is 90% lines, functions, and statements enforced via `tdeck.yml`.
