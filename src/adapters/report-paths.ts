import path from 'node:path';
import type { HostPathMapper } from '../plugins/contracts.ts';

export interface PathBase {
  readonly cwd: string;
  readonly projectRoot: string;
  readonly toHost: HostPathMapper;
}

export const hostPathOf = (base: PathBase, file: string): string =>
  path.resolve(base.cwd, base.toHost(file));

export const projectPath = (base: PathBase, file: string): string =>
  path.relative(base.projectRoot, hostPathOf(base, file));

const PERCENT = 100;
const DECIMAL_PLACES = 100;

export interface CoveredTotal {
  readonly covered: number;
  readonly total: number;
}

export const noneCovered = (): CoveredTotal => ({ covered: 0, total: 0 });

export const addCovered = (
  left: CoveredTotal,
  right: CoveredTotal,
): CoveredTotal => ({
  covered: left.covered + right.covered,
  total: left.total + right.total,
});

export function percentOf({ covered, total }: CoveredTotal): number {
  if (total === 0) return PERCENT;
  return (
    Math.round((covered / total) * PERCENT * DECIMAL_PLACES) / DECIMAL_PLACES
  );
}
