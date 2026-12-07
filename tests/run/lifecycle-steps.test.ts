import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { NO_OPTIONS } from '../../src/plugins/contracts.ts';
import { expect, test } from 'vitest';
import { StepRole, type ResolvedContainer } from '../../src/config/resolved.ts';
import {
  ContainerSetupError,
  defineContainerRuntime,
  type ContainerTarget,
} from '../../src/plugins/container-contracts.ts';
import { executeSuite } from '../../src/run/suite-executor.ts';
import {
  appendLine,
  executionContext,
  executionDir,
  nodeStep,
  REPORT_FILE,
  suiteIn,
} from './execution.ts';

const MAIN_EXIT_CODE = 3;
const AFTER_EXIT_CODE = 4;
const COMMAND_NOT_FOUND = 127;
const FAILURE_LINE = 3;

const exitWith = (code: number): string => `process.exit(${code})`;

test('after steps run after a failed main step, in order, and the main exit code wins', async () => {
  const dir = executionDir();
  const trail = path.join(dir, 'trail.txt');
  const suite = suiteIn(dir, {
    steps: [
      nodeStep(dir, { role: StepRole.main, script: exitWith(MAIN_EXIT_CODE) }),
      nodeStep(dir, { role: StepRole.after, script: appendLine(trail, 'one') }),
      nodeStep(dir, {
        role: StepRole.after,
        script: exitWith(AFTER_EXIT_CODE),
      }),
      nodeStep(dir, { role: StepRole.after, script: appendLine(trail, 'two') }),
    ],
  });
  const result = await executeSuite(suite, executionContext(dir));
  expect(result.execution).toMatchObject({ exitCode: MAIN_EXIT_CODE });
  expect(readFileSync(trail, 'utf8')).toBe('one\ntwo\n');
});

test('a failing after step fails an otherwise passing suite', async () => {
  const dir = executionDir();
  const suite = suiteIn(dir, {
    steps: [
      nodeStep(dir, { role: StepRole.main, script: exitWith(0) }),
      nodeStep(dir, {
        role: StepRole.after,
        script: exitWith(AFTER_EXIT_CODE),
      }),
    ],
  });
  const result = await executeSuite(suite, executionContext(dir));
  expect(result.execution).toMatchObject({ exitCode: AFTER_EXIT_CODE });
});

test('after steps still run when the suite is interrupted before it starts', async () => {
  const dir = executionDir();
  const trail = path.join(dir, 'trail.txt');
  const controller = new AbortController();
  controller.abort();
  const suite = suiteIn(dir, {
    steps: [
      nodeStep(dir, { role: StepRole.main, script: appendLine(trail, 'main') }),
      nodeStep(dir, {
        role: StepRole.after,
        script: appendLine(trail, 'after'),
      }),
    ],
  });
  await executeSuite(
    suite,
    executionContext(dir, { signal: controller.signal }),
  );
  expect(readFileSync(trail, 'utf8')).toBe('after\n');
});

function emulatedContainer(dir: string): ResolvedContainer {
  const report = path.join(dir, REPORT_FILE);
  const junit = [
    '<testsuite name="s">',
    '  <testcase name="breaks" file="/ctr/src/app.test.ts">',
    '    <failure message="boom">expected 1 to be 2\n    at /ctr/src/app.test.ts:3:1</failure>',
    '  </testcase>',
    '</testsuite>',
  ].join('\n');
  const target: ContainerTarget = {
    mounts: [{ host: dir, container: '/ctr' }],
    shadowed: [],
    command: (invocation) => ({
      argv: [
        process.execPath,
        '-e',
        `const fs = require("node:fs"); fs.mkdirSync(${JSON.stringify(path.dirname(report))}, { recursive: true }); fs.writeFileSync(${JSON.stringify(report)}, ${JSON.stringify(junit)}); console.log("workdir=" + ${JSON.stringify(invocation.workdir)} + " argv=" + ${JSON.stringify(invocation.argv.join(' '))} + " REPORT=" + process.env.REPORT); process.exit(1);`,
      ],
      env: invocation.env,
    }),
    signal: () => null,
  };
  return {
    name: 'emulated',
    runtime: defineContainerRuntime({
      name: 'emulated',
      optionsSchema: NO_OPTIONS,
      prepare: () => Promise.resolve(target),
    }),
    options: {},
    mounts: [],
    passEnv: [],
  };
}

test('container steps run through the runtime with container paths, and report paths come back relative', async () => {
  const dir = executionDir();
  const container = emulatedContainer(dir);
  const main = nodeStep(dir, { role: StepRole.main, script: 'unused' });
  const suite = suiteIn(dir, {
    container: container,
    steps: [
      {
        ...main,
        env: { REPORT: path.join(dir, REPORT_FILE) },
        container: container,
      },
    ],
  });
  const result = await executeSuite(suite, executionContext(dir));
  expect(result.failures).toMatchObject([
    {
      location: { file: 'src/app.test.ts', line: FAILURE_LINE },
      test: 'breaks',
    },
  ]);
  const log = readFileSync(suite.logPath, 'utf8');
  expect(log).toContain('workdir=/ctr ');
  expect(log).toContain(`argv=${process.execPath} -e unused`);
  expect(log).toContain('REPORT=/ctr/reports/out.xml');
});

test('a container that cannot be prepared fails the step with its reason', async () => {
  const dir = executionDir();
  const broken: ResolvedContainer = {
    ...emulatedContainer(dir),
    runtime: defineContainerRuntime({
      name: 'broken',
      optionsSchema: NO_OPTIONS,
      prepare: () =>
        Promise.reject(new ContainerSetupError('docker inspect failed: gone')),
    }),
  };
  const main = nodeStep(dir, { role: StepRole.main, script: exitWith(0) });
  const suite = suiteIn(dir, {
    container: broken,
    steps: [{ ...main, container: broken }],
  });
  const result = await executeSuite(suite, executionContext(dir));
  expect(result.execution).toMatchObject({ exitCode: COMMAND_NOT_FOUND });
  expect(readFileSync(suite.logPath, 'utf8')).toContain(
    'docker inspect failed: gone',
  );
});
