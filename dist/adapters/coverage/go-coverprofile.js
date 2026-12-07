import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { directoryAndAncestors, isFile } from "../../files.js";
import { addCovered, noneCovered, percentOf, projectPath, } from "../report-paths.js";
export const GO_COVERPROFILE_FORMAT = 'go-coverprofile';
const METRICS = ['statements'];
const NEWLINE = /\r?\n/;
const GO_MODULE_FILE = 'go.mod';
const MODULE_DIRECTIVE = /^module\s+(?<module>\S+)/m;
const IMPORT_PATH_SEPARATOR = '/';
const BLOCK_LINE = /^(?<file>.+):(?<range>\d+\.\d+,\d+\.\d+) (?<statements>\d+) (?<count>\d+)$/;
function blockOf(line) {
    const groups = BLOCK_LINE.exec(line)?.groups;
    if (groups === undefined)
        return [];
    return [
        {
            key: `${groups.file}:${groups.range}`,
            file: groups.file,
            statements: Number(groups.statements),
            count: Number(groups.count),
        },
    ];
}
const mostExecuted = (blocks) => blocks.reduce((best, block) => (block.count > best.count ? block : best));
function uniqueBlocks(text) {
    const blocks = text.split(NEWLINE).flatMap(blockOf);
    const byKey = Map.groupBy(blocks, (block) => block.key);
    return [...byKey.values()].map(mostExecuted);
}
const statementsOf = (block) => ({
    covered: block.count > 0 ? block.statements : 0,
    total: block.statements,
});
const coverageOf = (blocks) => blocks.map(statementsOf).reduce(addCovered, noneCovered());
async function moduleIn(dir) {
    const text = await readFile(path.join(dir, GO_MODULE_FILE), 'utf8');
    const importPath = MODULE_DIRECTIVE.exec(text)?.groups?.module;
    if (importPath === undefined)
        return null;
    return { importPath: importPath, dir: dir };
}
async function goModuleFor(cwd) {
    const moduleDir = directoryAndAncestors(cwd).find((dir) => isFile(path.join(dir, GO_MODULE_FILE)));
    if (moduleDir === undefined)
        return null;
    return moduleIn(moduleDir);
}
function sourceFile(importFile, goModule) {
    if (goModule === null)
        return importFile;
    const prefix = `${goModule.importPath}${IMPORT_PATH_SEPARATOR}`;
    if (!importFile.startsWith(prefix))
        return importFile;
    return path.join(goModule.dir, importFile.slice(prefix.length));
}
async function readCoverprofile(context) {
    const blocks = uniqueBlocks(await readFile(context.file, 'utf8'));
    const goModule = await goModuleFor(context.cwd);
    const byFile = Map.groupBy(blocks, (block) => block.file);
    return {
        totals: { statements: percentOf(coverageOf(blocks)) },
        files: [...byFile].map(([file, fileBlocks]) => ({
            file: projectPath(context, sourceFile(file, goModule)),
            values: { statements: percentOf(coverageOf(fileBlocks)) },
        })),
    };
}
export const goCoverprofileAdapter = {
    name: GO_COVERPROFILE_FORMAT,
    metrics: METRICS,
    read: readCoverprofile,
};
