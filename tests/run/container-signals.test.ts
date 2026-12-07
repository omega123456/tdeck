import { expect, test } from 'vitest';
import {
  containerTreeSignals,
  type TreeSignals,
} from '../../src/run/process-tree.ts';

const CLI_PID = 4242;

interface Recorder {
  readonly events: string[];
  readonly host: TreeSignals;
  run(command: string, args: readonly string[]): void;
}

function recorder(): Recorder {
  const events: string[] = [];
  return {
    events: events,
    host: {
      terminate: (pid) => events.push(`host terminate ${pid}`),
      kill: (pid) => events.push(`host kill ${pid}`),
    },
    run: (command, args) => events.push([command, ...args].join(' ')),
  };
}

test('terminating a container step signals the container and leaves the CLI to exit on its own', () => {
  const record = recorder();
  const signals = containerTreeSignals(
    record.host,
    {
      terminate: ['docker', 'kill', '--signal', 'TERM', 'tdeck-unit-1'],
      kill: ['docker', 'rm', '--force', 'tdeck-unit-1'],
    },
    record.run,
  );
  signals.terminate(CLI_PID);
  signals.kill(CLI_PID);
  expect(record.events).toEqual([
    'docker kill --signal TERM tdeck-unit-1',
    'docker rm --force tdeck-unit-1',
    'host kill 4242',
  ]);
});

test('a runtime without signal commands falls back to signalling the CLI process', () => {
  const record = recorder();
  const signals = containerTreeSignals(
    record.host,
    { terminate: null, kill: null },
    record.run,
  );
  signals.terminate(CLI_PID);
  signals.kill(CLI_PID);
  expect(record.events).toEqual(['host terminate 4242', 'host kill 4242']);
});
