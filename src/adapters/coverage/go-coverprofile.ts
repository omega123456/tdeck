import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { CoverageSummary } from '../../model/coverage.ts';
import type {
  CoverageAdapter,
  CoverageAdapterContext,
} from '../../plugins/contracts.ts';
import { directoryAndAncestors, isFile } from '../../files.ts';
import {
  addCovered,
  noneCovered,
  percentOf,
  projectPath,
  type CoveredTotal,
} from '../report-paths.ts';

export const GO_COVERPROFILE_FORMAT = 'go-coverprofile';

const METRICS = ['statements'];
const NEWLINE = /\r?\n/;
const GO_MODULE_FILE = 'go.mod';
const MODULE_DIRECTIVE = /^module\s+(?<module>\S+)/m;
const IMPORT_PATH_SEPARATOR = '/';
const BLOCK_LINE =
  /^(?<file>.+):(?<range>\d+\.\d+,\d+\.\d+) (?<statements>\d+) (?<count>\d+)$/;

interface Block {
  readonly key: string;
  readonly file: string;
  readonly statements: number;
  readonly count: number;
}

interface GoModule {
  readonly importPath: string;
  readonly dir: string;
}

function blockOf(line: string): Block[] {
  const groups = BLOCK_LINE.exec(line)?.groups;
  if (groups === undefined) return [];
  return [
    {
      key: `${groups.file}:${groups.range}`,
      file: groups.file,
      statements: Number(groups.statements),
      count: Number(groups.count),
    },
  ];
}

const mostExecuted = (blocks: readonly Block[]): Block =>
  blocks.reduce((best, block) => (block.count > best.count ? block : best));

function uniqueBlocks(text: string): Block[] {
  const blocks = text.split(NEWLINE).flatMap(blockOf);
  const byKey = Map.groupBy(blocks, (block) => block.key);
  return [...byKey.values()].map(mostExecuted);
}

const statementsOf = (block: Block): CoveredTotal => ({
  covered: block.count > 0 ? block.statements : 0,
  total: block.statements,
});

const coverageOf = (blocks: readonly Block[]): CoveredTotal =>
  blocks.map(statementsOf).reduce(addCovered, noneCovered());

async function moduleIn(dir: string): Promise<GoModule | null> {
  const text = await readFile(path.join(dir, GO_MODULE_FILE), 'utf8');
  const importPath = MODULE_DIRECTIVE.exec(text)?.groups?.module;
  if (importPath === undefined) return null;
  return { importPath: importPath, dir: dir };
}

async function goModuleFor(cwd: string): Promise<GoModule | null> {
  const moduleDir = directoryAndAncestors(cwd).find((dir) =>
    isFile(path.join(dir, GO_MODULE_FILE)),
  );
  if (moduleDir === undefined) return null;
  return moduleIn(moduleDir);
}

function sourceFile(importFile: string, goModule: GoModule | null): string {
  if (goModule === null) return importFile;
  const prefix = `${goModule.importPath}${IMPORT_PATH_SEPARATOR}`;
  if (!importFile.startsWith(prefix)) return importFile;
  return path.join(goModule.dir, importFile.slice(prefix.length));
}

async function readCoverprofile(
  context: CoverageAdapterContext,
): Promise<CoverageSummary> {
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

export const goCoverprofileAdapter: CoverageAdapter = {
  name: GO_COVERPROFILE_FORMAT,
  metrics: METRICS,
  read: readCoverprofile,
};
