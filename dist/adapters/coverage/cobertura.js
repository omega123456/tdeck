import path from 'node:path';
import { addCovered, hostPathOf, noneCovered, percentOf, projectPath, } from "../report-paths.js";
import { attributeOf, childElement, childElements, elementsNamed, numberAttribute, readXml, textOf, } from "../xml.js";
export const COBERTURA_FORMAT = 'cobertura';
const METRICS = ['lines', 'branches'];
const CONDITION_COUNTS = /\((?<covered>\d+)\/(?<total>\d+)\)/;
const noCounters = () => ({
    lines: noneCovered(),
    branches: noneCovered(),
});
const addCounters = (left, right) => ({
    lines: addCovered(left.lines, right.lines),
    branches: addCovered(left.branches, right.branches),
});
function lineBranches(line) {
    const condition = attributeOf(line, 'condition-coverage') ?? '';
    const groups = CONDITION_COUNTS.exec(condition)?.groups;
    if (groups === undefined)
        return noneCovered();
    return { covered: Number(groups.covered), total: Number(groups.total) };
}
const lineCounters = (line) => ({
    lines: { covered: numberAttribute(line, 'hits') > 0 ? 1 : 0, total: 1 },
    branches: lineBranches(line),
});
function classCounters(classElement) {
    const lines = childElement(classElement, 'lines');
    if (lines === undefined)
        return noCounters();
    return childElements(lines, 'line')
        .map(lineCounters)
        .reduce(addCounters, noCounters());
}
function valuesOf(counters, shape) {
    const lines = { lines: percentOf(counters.lines) };
    if (!shape.measuresBranches)
        return lines;
    return { ...lines, branches: percentOf(counters.branches) };
}
function sourceDirOf(nodes, context) {
    const source = elementsNamed(nodes, 'source').at(0);
    if (source === undefined)
        return context.cwd;
    return hostPathOf(context, textOf(source).trim());
}
function totalsOf(root) {
    if (root === undefined)
        return noCounters();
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
function filesOf(nodes, shape) {
    const classes = elementsNamed(nodes, 'class');
    const byFile = Map.groupBy(classes, (classElement) => path.resolve(shape.sourceDir, attributeOf(classElement, 'filename') ?? ''));
    return [...byFile].map(([file, fileClasses]) => ({
        file: projectPath(shape.context, file),
        values: valuesOf(fileClasses.map(classCounters).reduce(addCounters, noCounters()), shape),
    }));
}
async function readCobertura(context) {
    const nodes = await readXml(context.file);
    const totals = totalsOf(elementsNamed(nodes, 'coverage').at(0));
    const shape = {
        context: context,
        sourceDir: sourceDirOf(nodes, context),
        measuresBranches: totals.branches.total > 0,
    };
    return { totals: valuesOf(totals, shape), files: filesOf(nodes, shape) };
}
export const coberturaAdapter = {
    name: COBERTURA_FORMAT,
    metrics: METRICS,
    read: readCobertura,
};
