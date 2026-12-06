import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { INTERNAL_ERROR_EXIT_CODE } from '../../src/cli/main.ts';
import { CONFIG_ERROR_EXIT_CODE } from '../../src/reporters/view/config-errors.ts';
import {
  CRASHING_PLUGIN,
  INVALID_CONFIG,
  PASSING_XML,
  runCli,
  stubCommand,
  TempProjects,
} from './harness.ts';

const projects = new TempProjects();
const PACKAGE_JSON = path.join(import.meta.dirname, '..', '..', 'package.json');

afterEach(() => projects.cleanup());

test('--help prints usage and --version prints the package version with exit 0', async () => {
  const dir = projects.create();
  const help = await runCli({ cwd: dir, argv: ['--help'] });
  expect(help.exitCode).toBe(0);
  expect(help.stdout).toContain('Usage: tdeck [options]');
  expect(help.stdout).toContain('--bail-after');
  expect(help.stderr).toBe('');

  const expectedVersion = JSON.parse(
    readFileSync(PACKAGE_JSON, 'utf8'),
  ).version;
  const version = await runCli({ cwd: dir, argv: ['--version'] });
  expect(version.exitCode).toBe(0);
  expect(version.stdout).toBe(`${expectedVersion}\n`);
  expect(version.stderr).toBe('');
});

test('missing config file and invalid config exit 2 on stderr and emit GitHub ::error lines on stdout', async () => {
  const emptyDir = projects.create();
  const missing = await runCli({ cwd: emptyDir });
  expect(missing.exitCode).toBe(CONFIG_ERROR_EXIT_CODE);
  expect(missing.stderr).toContain('Config error');
  expect(missing.stderr).toContain('no tdeck.yml, tdeck.yaml or tdeck.json');
  expect(missing.stdout).toBe('');

  const invalid = await runCli({
    cwd: path.dirname(INVALID_CONFIG),
    argv: ['--config', INVALID_CONFIG],
    env: { GITHUB_ACTIONS: 'true' },
  });
  expect(invalid.exitCode).toBe(CONFIG_ERROR_EXIT_CODE);
  expect(invalid.stderr).toContain('Config error');
  expect(invalid.stderr).toContain('concurrency');
  expect(invalid.stdout).toContain('::error ');
  expect(invalid.stdout).not.toContain('tdeck: start');
});

test('usage errors for unknown flags, bail conflicts, unknown suites, and empty selections exit 2', async () => {
  const scratch = projects.create();
  const xml = path.join(scratch, 'unit.xml');
  const projectDir = projects.create({
    suites: {
      unit: {
        runner: 'Stub',
        tags: ['fast'],
        command: stubCommand(['--junit', xml, '--junit-xml', PASSING_XML]),
        results: { format: 'junit', path: xml },
      },
    },
  });

  const unknownFlag = await runCli({ cwd: projectDir, argv: ['--unknown'] });
  expect(unknownFlag.exitCode).toBe(CONFIG_ERROR_EXIT_CODE);
  expect(unknownFlag.stderr).toContain('Usage error');
  expect(unknownFlag.stderr).toContain('--unknown');

  const bailConflict = await runCli({
    cwd: projectDir,
    argv: ['--bail', '--bail-after', '2'],
  });
  expect(bailConflict.exitCode).toBe(CONFIG_ERROR_EXIT_CODE);
  expect(bailConflict.stderr).toContain('cannot be used together');

  const unknownSuite = await runCli({
    cwd: projectDir,
    argv: ['--suite', 'ghost'],
  });
  expect(unknownSuite.exitCode).toBe(CONFIG_ERROR_EXIT_CODE);
  expect(unknownSuite.stderr).toContain('Usage error');
  expect(unknownSuite.stderr).toContain('ghost');

  const emptySelection = await runCli({
    cwd: projectDir,
    argv: ['--exclude-tag', 'fast'],
  });
  expect(emptySelection.exitCode).toBe(CONFIG_ERROR_EXIT_CODE);
  expect(emptySelection.stderr).toContain('Usage error');
});

test('unexpected internal errors exit 3 with one-line stderr message and print stack trace only under TDECK_DEBUG=1', async () => {
  const scratch = projects.create();
  const xml = path.join(scratch, 'unit.xml');
  const projectDir = projects.create({
    plugins: [CRASHING_PLUGIN],
    reporter: 'crashing',
    suites: {
      unit: {
        runner: 'Stub',
        command: stubCommand(['--junit', xml, '--junit-xml', PASSING_XML]),
        results: { format: 'junit', path: xml },
      },
    },
  });

  const normal = await runCli({ cwd: projectDir });
  expect(normal.exitCode).toBe(INTERNAL_ERROR_EXIT_CODE);
  expect(normal.stderr).toBe(
    'tdeck: internal error: simulated internal crash\n',
  );

  const debug = await runCli({
    cwd: projectDir,
    env: { TDECK_DEBUG: '1' },
  });
  expect(debug.exitCode).toBe(INTERNAL_ERROR_EXIT_CODE);
  expect(debug.stderr).toContain(
    'tdeck: internal error: simulated internal crash\n',
  );
  expect(debug.stderr).toContain('Error: simulated internal crash');
  expect(debug.stderr).toContain('at ');
});
