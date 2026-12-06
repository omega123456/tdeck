import { expect, test } from 'vitest';
import { StopReason } from '../../src/plugins/contracts.ts';
import {
  FORCE_QUIT_EXIT_CODE,
  handleInterrupts,
  type InterruptListener,
} from '../../src/run/interrupt.ts';
import { QueueState } from '../../src/run/queue-state.ts';

const CONCURRENCY_TWO = 2;

test('QueueState enforces config order, concurrency, exclusive blocking, failure count, and stop', () => {
  const initial = QueueState.of([
    { key: 'a', exclusive: false },
    { key: 'b', exclusive: false },
    { key: 'e2e', exclusive: true },
    { key: 'c', exclusive: false },
  ]);
  expect(initial.next(CONCURRENCY_TWO)?.key).toBe('a');
  const runningA = initial.started(initial.queued[0]);
  expect(runningA.next(CONCURRENCY_TWO)?.key).toBe('b');
  const runningAB = runningA.started(runningA.queued[0]);
  expect(runningAB.next(CONCURRENCY_TWO)).toBeNull();
  const onlyB = runningAB.finished({ key: 'a', exclusive: false }, true);
  expect(onlyB.failedCount).toBe(1);
  expect(onlyB.next(CONCURRENCY_TWO)).toBeNull();
  const idle = onlyB.finished({ key: 'b', exclusive: false }, false);
  expect(idle.next(CONCURRENCY_TWO)?.key).toBe('e2e');
  const runningExclusive = idle.started(idle.queued[0]);
  expect(runningExclusive.next(CONCURRENCY_TWO)).toBeNull();
  const stopped = runningExclusive.stopped(StopReason.bail);
  expect(stopped.isStopping).toBe(true);
  expect(stopped.queued).toEqual([]);
  expect(stopped.next(CONCURRENCY_TWO)).toBeNull();
});

test('handleInterrupts triggers graceful interrupt on first SIGINT and force-quits with 130 on second', async () => {
  const listeners = new Set<InterruptListener>();
  const source = {
    subscribe: (listener: InterruptListener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  let stopping = false;
  const events: string[] = [];
  const exitCodes: number[] = [];
  const unsubscribe = handleInterrupts(
    { source: source, exit: (code) => exitCodes.push(code) },
    {
      isStopping: () => stopping,
      interrupt: () => {
        stopping = true;
        events.push('interrupt');
      },
      forceQuit: async () => {
        events.push('forceQuit');
      },
    },
  );
  listeners.forEach((listener) => listener());
  expect(events).toEqual(['interrupt']);
  expect(exitCodes).toEqual([]);
  listeners.forEach((listener) => listener());
  await Promise.resolve();
  expect(events).toEqual(['interrupt', 'forceQuit']);
  expect(exitCodes).toEqual([FORCE_QUIT_EXIT_CODE]);
  unsubscribe();
  expect(listeners.size).toBe(0);
});
