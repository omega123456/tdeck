import { spawn } from 'node:child_process';
import {
  appendFileSync,
  copyFileSync,
  mkdirSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    junit: { type: 'string' },
    'junit-fixture': { type: 'string' },
    'junit-xml': { type: 'string' },
    coverage: { type: 'string' },
    'coverage-fixture': { type: 'string' },
    exit: { type: 'string' },
    delay: { type: 'string' },
    hang: { type: 'boolean' },
    'write-before-hang': { type: 'boolean' },
    marker: { type: 'boolean' },
    log: { type: 'string', multiple: true },
    'record-file': { type: 'string' },
    label: { type: 'string' },
    'grandchild-pid': { type: 'string' },
    'print-env': { type: 'string', multiple: true },
  },
  strict: true,
});

function ensureParent(file) {
  mkdirSync(path.dirname(file), { recursive: true });
}

function writeReports() {
  if (values.junit !== undefined) {
    ensureParent(values.junit);
    if (values['junit-fixture'] !== undefined) {
      copyFileSync(values['junit-fixture'], values.junit);
    } else {
      const xml =
        values['junit-xml'] ??
        '<testsuite name="stub"><testcase name="passes"/></testsuite>';
      writeFileSync(values.junit, xml);
    }
  }
  if (
    values.coverage !== undefined &&
    values['coverage-fixture'] !== undefined
  ) {
    ensureParent(values.coverage);
    copyFileSync(values['coverage-fixture'], values.coverage);
  }
}

function record(event) {
  if (values['record-file'] === undefined || values.label === undefined) return;
  ensureParent(values['record-file']);
  appendFileSync(values['record-file'], `${event}:${values.label}\n`);
}

function spawnGrandchild(pidFile) {
  const child = spawn(
    process.execPath,
    ['-e', 'setInterval(() => {}, 60000)'],
    {
      stdio: 'ignore',
    },
  );
  ensureParent(pidFile);
  writeFileSync(pidFile, String(child.pid));
}

record('start');

for (const line of values.log ?? []) {
  process.stdout.write(`${line}\n`);
}

for (const name of values['print-env'] ?? []) {
  process.stdout.write(`${name}=${process.env[name]}\n`);
}

if (values.marker === true) {
  process.stdout.write('@@tdeck-progress {"done":1,"total":2}\n');
  process.stdout.write(
    'normal output before marker @@tdeck-progress {"done":2,"total":2}\n',
  );
}

if (values['grandchild-pid'] !== undefined) {
  spawnGrandchild(values['grandchild-pid']);
}

if (values['write-before-hang'] === true) {
  writeReports();
}

if (values.delay !== undefined) {
  await delay(Number(values.delay));
}

if (values.hang === true) {
  await new Promise(() => {});
}

if (values['write-before-hang'] !== true) {
  writeReports();
}

record('end');
process.exit(values.exit === undefined ? 0 : Number(values.exit));
