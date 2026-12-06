import path from 'node:path';
import { directoryAndAncestors, isFile } from '../files.ts';
import {
  directoryProblem,
  failed,
  succeeded,
  usageProblem,
  type Outcome,
} from './problems.ts';

export const CONFIG_FILE_NAMES = ['tdeck.yml', 'tdeck.yaml', 'tdeck.json'];

export const CONFIG_FLAG = '--config';

export interface DiscoveryRequest {
  readonly cwd: string;
  readonly explicitPath: string | null;
}

const configIn = (dir: string): string | undefined =>
  CONFIG_FILE_NAMES.map((name) => path.join(dir, name)).find(isFile);

function explicitConfig(cwd: string, explicitPath: string): Outcome<string> {
  const file = path.resolve(cwd, explicitPath);
  if (isFile(file)) return succeeded(file);
  return failed([
    usageProblem({ flag: CONFIG_FLAG, message: `no config file at ${file}` }),
  ]);
}

const notFound = (cwd: string): Outcome<string> =>
  failed([
    directoryProblem({
      dir: cwd,
      message: 'no tdeck.yml, tdeck.yaml or tdeck.json found here or above',
    }),
  ]);

export function discoverConfig(request: DiscoveryRequest): Outcome<string> {
  if (request.explicitPath !== null) {
    return explicitConfig(request.cwd, request.explicitPath);
  }
  const cwd = path.resolve(request.cwd);
  const found = directoryAndAncestors(cwd)
    .map(configIn)
    .find((file) => file !== undefined);
  if (found === undefined) return notFound(cwd);
  return succeeded(found);
}
