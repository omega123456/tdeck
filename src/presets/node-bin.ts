import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { looseObject, optional, parse, record, string, union } from 'valibot';
import { installedPackageDir } from '../files.ts';
import {
  argvCommand,
  type ArgvCommand,
  type PackageBinary,
} from '../plugins/contracts.ts';

const PACKAGE_MANIFEST = 'package.json';

const BinManifest = looseObject({
  bin: optional(union([string(), record(string(), string())])),
});

export class MissingBinaryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MissingBinaryError';
  }
}

function binScript(binary: PackageBinary, packageDir: string): string {
  const manifestFile = path.join(packageDir, PACKAGE_MANIFEST);
  const manifest = parse(
    BinManifest,
    JSON.parse(readFileSync(manifestFile, 'utf8')),
  );
  const bin = manifest.bin;
  const script = typeof bin === 'object' ? bin[binary.binary] : bin;
  if (script === undefined) {
    throw new MissingBinaryError(
      `package "${binary.packageName}" has no "${binary.binary}" binary`,
    );
  }
  return path.resolve(packageDir, script);
}

export function resolvePackageBinary(
  binary: PackageBinary,
  cwd: string,
): ArgvCommand {
  const packageDir = installedPackageDir(binary.packageName, cwd);
  if (packageDir === undefined) {
    throw new MissingBinaryError(
      `package "${binary.packageName}" is not installed in ${cwd} or above`,
    );
  }
  return argvCommand([
    process.execPath,
    binScript(binary, packageDir),
    ...binary.args,
  ]);
}
