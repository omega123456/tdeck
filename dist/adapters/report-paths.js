import path from 'node:path';
export const hostPathOf = (base, file) => path.resolve(base.cwd, base.toHost(file));
export const projectPath = (base, file) => path.relative(base.projectRoot, hostPathOf(base, file));
const PERCENT = 100;
const DECIMAL_PLACES = 100;
export const noneCovered = () => ({ covered: 0, total: 0 });
export const addCovered = (left, right) => ({
    covered: left.covered + right.covered,
    total: left.total + right.total,
});
export function percentOf({ covered, total }) {
    if (total === 0)
        return PERCENT;
    return (Math.round((covered / total) * PERCENT * DECIMAL_PLACES) / DECIMAL_PLACES);
}
