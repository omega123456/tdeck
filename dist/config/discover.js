import path from 'node:path';
import { directoryAndAncestors, isFile } from "../files.js";
import { directoryProblem, failed, succeeded, usageProblem, } from "./problems.js";
export const CONFIG_FILE_NAMES = ['tdeck.yml', 'tdeck.yaml', 'tdeck.json'];
export const CONFIG_FLAG = '--config';
const configIn = (dir) => CONFIG_FILE_NAMES.map((name) => path.join(dir, name)).find(isFile);
function explicitConfig(cwd, explicitPath) {
    const file = path.resolve(cwd, explicitPath);
    if (isFile(file))
        return succeeded(file);
    return failed([
        usageProblem({ flag: CONFIG_FLAG, message: `no config file at ${file}` }),
    ]);
}
const notFound = (cwd) => failed([
    directoryProblem({
        dir: cwd,
        message: 'no tdeck.yml, tdeck.yaml or tdeck.json found here or above',
    }),
]);
export function discoverConfig(request) {
    if (request.explicitPath !== null) {
        return explicitConfig(request.cwd, request.explicitPath);
    }
    const cwd = path.resolve(request.cwd);
    const found = directoryAndAncestors(cwd)
        .map(configIn)
        .find((file) => file !== undefined);
    if (found === undefined)
        return notFound(cwd);
    return succeeded(found);
}
