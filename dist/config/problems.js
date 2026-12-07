export const LocationKind = {
    source: 'source',
    commandLine: 'command line',
    directory: 'directory',
};
export const succeeded = (value) => ({
    ok: true,
    value: value,
});
export const failed = (problems) => ({ ok: false, problems: problems });
const PATH_SEPARATOR = '.';
export const dottedPath = (segments) => segments.join(PATH_SEPARATOR);
export class SourceLines {
    file;
    #lines;
    constructor(file, lines) {
        this.file = file;
        this.#lines = lines;
    }
    lineOf(segments) {
        const lengthsLongestFirst = [...segments.keys()].map((index) => segments.length - index);
        const line = lengthsLongestFirst
            .map((length) => this.#lines.get(dottedPath(segments.slice(0, length))))
            .find((candidate) => candidate !== undefined);
        return line ?? null;
    }
    problemAt(details) {
        return {
            location: {
                kind: LocationKind.source,
                file: this.file,
                line: this.lineOf(details.path),
            },
            path: dottedPath(details.path),
            message: details.message,
            suggestion: details.suggestion ?? null,
        };
    }
}
export const usageProblem = (details) => ({
    location: { kind: LocationKind.commandLine },
    path: details.flag,
    message: details.message,
    suggestion: details.suggestion ?? null,
});
export const directoryProblem = (details) => ({
    location: { kind: LocationKind.directory, dir: details.dir },
    path: '',
    message: details.message,
    suggestion: details.suggestion ?? null,
});
const sourceLineOf = (problem) => {
    if (problem.location.kind !== LocationKind.source)
        return Infinity;
    return problem.location.line ?? Infinity;
};
export const inLineOrder = (problems) => problems.toSorted((left, right) => sourceLineOf(left) - sourceLineOf(right));
export const isUsageProblem = (problem) => problem.location.kind === LocationKind.commandLine;
const distanceRow = (above, leftCharacter, rightCharacters) => rightCharacters.reduce((row, rightCharacter, rightIndex) => {
    const substitutionCost = leftCharacter === rightCharacter ? 0 : 1;
    const deletion = above[rightIndex + 1] + 1;
    const insertion = row[rightIndex] + 1;
    const substitution = above[rightIndex] + substitutionCost;
    return [...row, Math.min(deletion, insertion, substitution)];
}, [above[0] + 1]);
export const editDistance = (left, right) => {
    const rightCharacters = [...right];
    const firstRow = [...Array(rightCharacters.length + 1).keys()];
    const lastRow = [...left].reduce((above, leftCharacter) => distanceRow(above, leftCharacter, rightCharacters), firstRow);
    return lastRow[rightCharacters.length];
};
const CHARACTERS_PER_ALLOWED_EDIT = 3;
const allowedDistance = (name) => Math.max(1, Math.round(name.length / CHARACTERS_PER_ALLOWED_EDIT));
const rank = (name, candidate) => ({
    candidate: candidate,
    distance: editDistance(name.toLowerCase(), candidate.toLowerCase()),
});
export function closestMatch(name, candidates) {
    const closest = candidates
        .map((candidate) => rank(name, candidate))
        .filter((ranked) => ranked.distance <= allowedDistance(name))
        .toSorted((left, right) => left.distance - right.distance)
        .at(0);
    return closest?.candidate ?? null;
}
export function didYouMean(name, candidates) {
    const match = closestMatch(name, candidates);
    if (match === null)
        return null;
    return `did you mean "${match}"?`;
}
export const problemsOf = (outcome) => outcome.ok ? [] : outcome.problems;
const valuesOf = (outcome) => outcome.ok ? [outcome.value] : [];
export function allSucceeded(outcomes) {
    const problems = outcomes.flatMap(problemsOf);
    if (problems.length > 0)
        return failed(problems);
    return succeeded(outcomes.flatMap(valuesOf));
}
export const unknownName = (catalogue, name) => ({
    message: `unknown ${catalogue.kind} "${name}"`,
    suggestion: didYouMean(name, catalogue.names()),
});
