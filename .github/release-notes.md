### Features

- Progress readings can name the file that just finished. Marker lines accept an optional `file` key, and regex progress readers accept an optional `file` named group.
- The bundled Vitest, Jest and Playwright runner reporters send the file name with each progress update, as a path relative to the working directory.
- The `pytest` preset captures the test file from each progress line.
- The `plain` reporter now prints a line each time a suite's progress changes, with the file name when one is known. Identical repeats are skipped. It previously printed only at suite start and finish, so CI logs get more lines.

Install with `pnpm add -D github:omega123456/tdeck#1.2.0`.
