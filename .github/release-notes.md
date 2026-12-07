### Features

- Run suites inside containers. A suite can set `container` to a name from the new top-level `containers` map, an inline definition, or `false`. tdeck runs the test command in that container, and reports, coverage gates, progress, env, Ctrl-C and failure locations behave as they do on the host.
- Built-in container runtimes: `compose`, `compose-exec`, `docker` and `docker-exec`. Container runtimes are a new plugin registry (`defineContainerRuntime`). Set `engine` to swap the CLI that is used.
- Host paths in step arguments and env are rewritten to container paths, and reported paths are mapped back to host paths. Mounts, hidden volumes and compose profiles are detected from `docker compose config` and `docker inspect`. `mounts` and `passEnv` cover anything that is not detected.
- New `after` steps always run, even after a failure or an interrupt. `before` and `after` steps can run in a container with `container: true` or a container name.

### Improvements

- Cancelling signals the container (TERM, then forced removal), so nothing is left running.
- Runner reporters are staged into `<outputDir>/.tdeck/` so containers can load them. Package binaries run as `npx --no <binary>` inside the container.

Install with `pnpm add -D github:omega123456/tdeck#1.1.0`.
