import path from 'node:path';
import type { CoverageSummary, MetricValues } from '../../model/coverage.ts';
import type {
  CoverageAdapter,
  CoverageAdapterContext,
} from '../../plugins/contracts.ts';
import {
  addCovered,
  hostPathOf,
  noneCovered,
  percentOf,
  projectPath,
  type CoveredTotal,
} from '../report-paths.ts';
import {
  attributeOf,
  childElement,
  childElements,
  elementsNamed,
  numberAttribute,
  readXml,
  textOf,
  type XmlElement,
} from '../xml.ts';

export const COBERTURA_FORMAT = 'cobertura';

const METRICS = ['lines', 'branches'];
const CONDITION_COUNTS = /\((?<covered>\d+)\/(?<total>\d+)\)/;

interface FileCounters {
  readonly lines: CoveredTotal;
  readonly branches: CoveredTotal;
}

const noCounters = (): FileCounters => ({
  lines: noneCovered(),
  branches: noneCovered(),
});

const addCounters = (
  left: FileCounters,
  right: FileCounters,
): FileCounters => ({
  lines: addCovered(left.lines, right.lines),
  branches: addCovered(left.branches, right.branches),
});

function lineBranches(line: XmlElement): CoveredTotal {
  const condition = attributeOf(line, 'condition-coverage') ?? '';
  const groups = CONDITION_COUNTS.exec(condition)?.groups;
  if (groups === undefined) return noneCovered();
  return { covered: Number(groups.covered), total: Number(groups.total) };
}

const lineCounters = (line: XmlElement): FileCounters => ({
  lines: { covered: numberAttribute(line, 'hits') > 0 ? 1 : 0, total: 1 },
  branches: lineBranches(line),
});

function classCounters(classElement: XmlElement): FileCounters {
  const lines = childElement(classElement, 'lines');
  if (lines === undefined) return noCounters();
  return childElements(lines, 'line')
    .map(lineCounters)
    .reduce(addCounters, noCounters());
}

interface ReportShape {
  readonly context: CoverageAdapterContext;
  readonly sourceDir: string;
  readonly measuresBranches: boolean;
}

function valuesOf(counters: FileCounters, shape: ReportShape): MetricValues {
  const lines = { lines: percentOf(counters.lines) };
  if (!shape.measuresBranches) return lines;
  return { ...lines, branches: percentOf(counters.branches) };
}

function sourceDirOf(
  nodes: (XmlElement | string)[],
  context: CoverageAdapterContext,
): string {
  const source = elementsNamed(nodes, 'source').at(0);
  if (source === undefined) return context.cwd;
  return hostPathOf(context, textOf(source).trim());
}

function totalsOf(root: XmlElement | undefined): FileCounters {
  if (root === undefined) return noCounters();
  return {
    lines: {
      covered: numberAttribute(root, 'lines-covered'),
      total: numberAttribute(root, 'lines-valid'),
    },
    branches: {
      covered: numberAttribute(root, 'branches-covered'),
      total: numberAttribute(root, 'branches-valid'),
    },
  };
}

function filesOf(nodes: (XmlElement | string)[], shape: ReportShape) {
  const classes = elementsNamed(nodes, 'class');
  const byFile = Map.groupBy(classes, (classElement) =>
    path.resolve(shape.sourceDir, attributeOf(classElement, 'filename') ?? ''),
  );
  return [...byFile].map(([file, fileClasses]) => ({
    file: projectPath(shape.context, file),
    values: valuesOf(
      fileClasses.map(classCounters).reduce(addCounters, noCounters()),
      shape,
    ),
  }));
}

async function readCobertura(
  context: CoverageAdapterContext,
): Promise<CoverageSummary> {
  const nodes = await readXml(context.file);
  const totals = totalsOf(elementsNamed(nodes, 'coverage').at(0));
  const shape = {
    context: context,
    sourceDir: sourceDirOf(nodes, context),
    measuresBranches: totals.branches.total > 0,
  };
  return { totals: valuesOf(totals, shape), files: filesOf(nodes, shape) };
}

export const coberturaAdapter: CoverageAdapter = {
  name: COBERTURA_FORMAT,
  metrics: METRICS,
  read: readCobertura,
};
