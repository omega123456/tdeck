import process from 'node:process';
import { expect, test } from 'vitest';
import {
  captureCommand,
  currentHostUser,
} from '../../src/containers/capture.ts';

const COMMAND_NOT_FOUND = 127;
const EXIT_CODE_SEVEN = 7;

test('captureCommand collects stdout, stderr and the exit code', async () => {
  const captured = await captureCommand({
    argv: [
      process.execPath,
      '-e',
      `process.stdout.write("out"); process.stderr.write("err"); process.exit(${EXIT_CODE_SEVEN})`,
    ],
    cwd: process.cwd(),
  });
  expect(captured).toEqual({
    exitCode: EXIT_CODE_SEVEN,
    stdout: 'out',
    stderr: 'err',
  });
});

test('captureCommand reports a missing executable as command not found', async () => {
  const captured = await captureCommand({
    argv: ['tdeck-no-such-engine'],
    cwd: process.cwd(),
  });
  expect(captured.exitCode).toBe(COMMAND_NOT_FOUND);
  expect(captured.stderr).toContain('tdeck-no-such-engine');
});

test('currentHostUser reports the POSIX identity of this process', () => {
  expect(currentHostUser()).toEqual({
    uid: process.getuid?.(),
    gid: process.getgid?.(),
  });
});
