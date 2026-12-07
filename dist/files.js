import { statSync } from 'node:fs';
import path from 'node:path';
const NODE_MODULES = 'node_modules';
const PACKAGE_MANIFEST = 'package.json';
export const isFile = (file) => statSync(file, { throwIfNoEntry: false })?.isFile() === true;
export function directoryAndAncestors(dir) {
    const parent = path.dirname(dir);
    if (parent === dir)
        return [dir];
    return [dir, ...directoryAndAncestors(parent)];
}
export const installedPackageDir = (packageName, fromDir) => directoryAndAncestors(fromDir)
    .map((dir) => path.join(dir, NODE_MODULES, packageName))
    .find((candidate) => isFile(path.join(candidate, PACKAGE_MANIFEST)));
