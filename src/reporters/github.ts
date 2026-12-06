import type { Failure } from '../model/failure.ts';
import type { RunResult } from '../model/run.ts';
import type { Warning } from '../model/warning.ts';
import type {
  Reporter,
  ReporterContext,
  ReporterDefinition,
} from '../plugins/contracts.ts';
import {
  plainDetailLines,
  plainFooterLine,
  plainSuiteFinishLine,
  plainSuiteStartLine,
} from './plain.ts';
import {
  escapeGitHubData,
  escapeGitHubProperty,
} from './view/config-errors.ts';

export const GITHUB_REPORTER = 'github';

function failureAnnotation(failure: Failure): string {
  const properties: string[] = [];
  if (failure.location !== null) {
    properties.push(`file=${escapeGitHubProperty(failure.location.file)}`);
    properties.push(`line=${failure.location.line}`);
  }
  properties.push(`title=${escapeGitHubProperty(failure.suite)}`);
  const firstLine = failure.message.at(0);
  const body =
    firstLine === undefined ? failure.test : `${failure.test}\n${firstLine}`;
  return `::error ${properties.join(',')}::${escapeGitHubData(body)}`;
}

function warningAnnotation(warning: Warning): string {
  const properties: string[] = [];
  if (warning.file !== null) {
    properties.push(`file=${escapeGitHubProperty(warning.file)}`);
  }
  properties.push(`title=${escapeGitHubProperty(warning.suite)}`);
  const detail = warning.file === null ? warning.detail : warning.firstMessage;
  const body = `${warning.label} (${warning.count})\n${detail}`;
  return `::warning ${properties.join(',')}::${escapeGitHubData(body)}`;
}

const failureOrder = (failure: Failure): number =>
  failure.location === null ? 1 : 0;

export function githubAnnotations(run: RunResult): string[] {
  const errors = run.entries
    .flatMap((entry) => entry.result.failures)
    .toSorted((left, right) => failureOrder(left) - failureOrder(right))
    .map(failureAnnotation);
  const warnings = run.entries.flatMap((entry) =>
    entry.result.warnings.map(warningAnnotation),
  );
  return [...errors, ...warnings];
}

export function createGitHubReporter(context: ReporterContext): Reporter {
  const writeLine = (line: string): void => {
    context.stdout.write(`${line}\n`);
  };
  return {
    runStarted: () => writeLine('tdeck: start'),
    suiteStarted: (event) => writeLine(plainSuiteStartLine(event.suite)),
    suiteProgress: () => undefined,
    suiteFinished: (event) =>
      writeLine(plainSuiteFinishLine(event.suite, event.result)),
    runStopping: () => undefined,
    runFinished: (event) => {
      githubAnnotations(event.run).forEach(writeLine);
      const details = plainDetailLines(event.run, context);
      if (details.length > 0) {
        writeLine('::group::Details');
        details.forEach(writeLine);
        writeLine('::endgroup::');
      }
      writeLine(plainFooterLine(event.run, context));
    },
    runAborted: () => undefined,
  };
}

export const githubReporter: ReporterDefinition = {
  name: GITHUB_REPORTER,
  create: createGitHubReporter,
};
