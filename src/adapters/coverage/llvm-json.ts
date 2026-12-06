import { readFile } from 'node:fs/promises';
import {
  array,
  looseObject,
  number,
  parse,
  record,
  string,
  type InferOutput,
} from 'valibot';
import type { CoverageSummary } from '../../model/coverage.ts';
import type {
  CoverageAdapter,
  CoverageAdapterContext,
} from '../../plugins/contracts.ts';
import { projectPath } from '../report-paths.ts';
import { declaredValues } from './metrics.ts';

export const LLVM_JSON_FORMAT = 'llvm-json';

const METRICS = ['lines', 'functions', 'regions'];

const Summary = record(string(), looseObject({ percent: number() }));

const ExportSchema = looseObject({
  data: array(
    looseObject({
      totals: Summary,
      files: array(looseObject({ filename: string(), summary: Summary })),
    }),
  ),
});

const valuesOf = (summary: InferOutput<typeof Summary>) =>
  declaredValues(
    METRICS,
    Object.fromEntries(
      Object.entries(summary).map(([name, metric]) => [name, metric.percent]),
    ),
  );

async function readLlvmSummary(
  context: CoverageAdapterContext,
): Promise<CoverageSummary | null> {
  const text = await readFile(context.file, 'utf8');
  const coverageExport = parse(ExportSchema, JSON.parse(text)).data.at(0);
  if (coverageExport === undefined) return null;
  return {
    totals: valuesOf(coverageExport.totals),
    files: coverageExport.files.map((entry) => ({
      file: projectPath(context, entry.filename),
      values: valuesOf(entry.summary),
    })),
  };
}

export const llvmJsonAdapter: CoverageAdapter = {
  name: LLVM_JSON_FORMAT,
  metrics: METRICS,
  read: readLlvmSummary,
};
