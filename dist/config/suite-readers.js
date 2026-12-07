import { progressReaderFor } from "../progress/reader.js";
import { COUNT_GROUP, namedGroupsOf, PERCENT_GROUP, } from "../progress/regex.js";
import { failed, succeeded, } from "./problems.js";
import { ProgressSource } from "./schema.js";
const REQUIRED_PROGRESS_GROUPS = {
    count: [COUNT_GROUP],
    percent: [PERCENT_GROUP],
};
const FAILURE_LOCATION_GROUPS = ['file', 'line'];
function compiledPattern(source) {
    try {
        return new RegExp(source);
    }
    catch {
        return null;
    }
}
const groupPlaceholder = (group) => `(?<${group}>...)`;
function patternProblem(source, requiredGroups) {
    const pattern = compiledPattern(source);
    if (pattern === null) {
        return { message: `invalid regex ${JSON.stringify(source)}` };
    }
    const groups = namedGroupsOf(pattern);
    const missing = requiredGroups.filter((group) => !groups.includes(group));
    if (missing.length === 0)
        return null;
    return {
        message: `regex needs the named group ${missing.map(groupPlaceholder).join(' and ')}`,
    };
}
export function progressFor(subject, defaults) {
    const progress = subject.config.progress ?? defaults?.progress ?? ProgressSource.marker;
    if (typeof progress === 'string') {
        return succeeded(progressReaderFor(progress));
    }
    const problem = patternProblem(progress.regex, REQUIRED_PROGRESS_GROUPS[progress.kind]);
    if (problem !== null) {
        return failed([subject.problem(['progress', 'regex'], problem)]);
    }
    return succeeded(progressReaderFor(progress));
}
export function failureLocationFor(subject, defaults) {
    const source = subject.config.failureLocation ?? defaults?.failureLocation ?? null;
    if (source === null)
        return succeeded(null);
    const problem = patternProblem(source, FAILURE_LOCATION_GROUPS);
    if (problem !== null) {
        return failed([subject.problem(['failureLocation'], problem)]);
    }
    return succeeded(new RegExp(source));
}
