import { spawn } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const LEAKED_HOST_PATH_EXIT_CODE = 125;
const COMPOSE_GLOBAL_FLAGS = new Set(['--file', '--project-name', '--profile']);
const RUN_SWITCHES = new Set(['--rm', '-T', '--no-deps']);

const [, stateDir, ...args] = process.argv.slice(2);
const statePath = (name) => path.join(stateDir, name);

appendFileSync(statePath('calls.jsonl'), `${JSON.stringify(args)}\n`);
const config = JSON.parse(readFileSync(statePath('compose.json'), 'utf8'));

function signalContainer(signal) {
  const name = args.at(-1);
  const pid = Number(readFileSync(statePath(`${name}.pid`), 'utf8'));
  try {
    process.kill(pid, signal);
  } catch {
    return;
  }
}

const escapePattern = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function hostPathsFor(service) {
  return config.services[service].volumes
    .filter((volume) => volume.type === 'bind')
    .map((volume) => ({ host: volume.source, container: volume.target }));
}

function toHostText(mounts, text) {
  return mounts.reduce(
    (current, mount) =>
      current.replace(
        new RegExp(`(^|[=,])${escapePattern(mount.container)}(?=/|$|,)`, 'g'),
        `$1${mount.host}`,
      ),
    text,
  );
}

function rejectLeakedHostPaths(mounts, texts) {
  const leaked = texts.find((text) =>
    mounts.some((mount) => text.includes(mount.host)),
  );
  if (leaked === undefined) return;
  process.stderr.write(`host path leaked into the container: ${leaked}\n`);
  process.exit(LEAKED_HOST_PATH_EXIT_CODE);
}

const RUN_OPTIONS = {
  '--name': (parsed, value) => {
    parsed.name = value;
  },
  '--workdir': (parsed, value) => {
    parsed.workdir = value;
  },
  '-e': (parsed, value) => {
    parsed.envNames.push(value);
  },
};

function parseRun(runArgs) {
  const parsed = { name: '', workdir: '/', envNames: [], rest: [] };
  let index = 0;
  while (index < runArgs.length) {
    const arg = runArgs[index];
    if (RUN_SWITCHES.has(arg)) {
      index += 1;
      continue;
    }
    const option = RUN_OPTIONS[arg];
    if (option === undefined) break;
    option(parsed, runArgs[index + 1]);
    index += 2;
  }
  parsed.rest = runArgs.slice(index);
  return parsed;
}

function runService(runArgs) {
  const run = parseRun(runArgs);
  const [service, executable, ...inner] = run.rest;
  const mounts = hostPathsFor(service);
  const envValues = run.envNames.map((name) => process.env[name] ?? '');
  rejectLeakedHostPaths(mounts, [run.workdir, ...inner, ...envValues]);
  const env = Object.fromEntries(
    run.envNames.map((name, index) => [name, envValues[index]]),
  );
  const child = spawn(
    executable,
    inner.map((arg) => toHostText(mounts, arg)),
    {
      cwd: toHostText(mounts, run.workdir),
      env: { PATH: process.env.PATH, ...env },
      stdio: 'inherit',
    },
  );
  writeFileSync(statePath(`${run.name}.pid`), String(child.pid));
  child.on('close', (code) => process.exit(code ?? 1));
}

function compose() {
  let index = 1;
  while (COMPOSE_GLOBAL_FLAGS.has(args[index])) index += 2;
  const subcommand = args[index];
  if (subcommand === 'config') {
    process.stdout.write(JSON.stringify(config));
    return;
  }
  runService(args.slice(index + 1));
}

const COMMANDS = {
  compose: compose,
  kill: () => signalContainer(`SIG${args[2]}`),
  rm: () => signalContainer('SIGKILL'),
};

COMMANDS[args[0]]();
