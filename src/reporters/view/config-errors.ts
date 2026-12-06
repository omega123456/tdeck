import path from 'node:path';
import {
  isUsageProblem,
  LocationKind,
  type Problem,
} from '../../config/problems.ts';
import { SuiteState } from '../../model/suite-state.ts';
import { Charset, type OutputStream } from '../../plugins/contracts.ts';
import { MAX_PANEL_WIDTH } from './columns.ts';
import {
  glyphSegment,
  painterFor,
  renderStyledLine,
  segment,
  type StyledLine,
} from './format.ts';
import { charsetFor, glyphsFor, type GlyphSet } from './glyphs.ts';

export const CONFIG_ERROR_EXIT_CODE = 2;

const MAX_PROBLEMS_SHOWN = 10;
const INDENT = '  ';
const DETAIL_INDENT = '      ';
const TRIPLE_SPACE = '   ';
const GITHUB_ACTIONS_TRUE = 'true';

export interface ConfigErrorRenderOptions {
  readonly cwd: string;
  readonly glyphs: GlyphSet;
}

export interface PresentConfigErrorsOptions {
  readonly problems: readonly Problem[];
  readonly cwd: string;
  readonly stdout: OutputStream;
  readonly stderr: OutputStream;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly platform?: NodeJS.Platform;
  readonly charset?: Charset;
}

function displayFile(file: string, cwd: string): string {
  const relative = path.relative(cwd, file);
  if (relative.length === 0) return path.basename(file);
  if (relative.startsWith('..')) return file;
  return relative;
}

function sourceLabelOf(problems: readonly Problem[], cwd: string): string {
  if (problems.every(isUsageProblem)) return 'command line';
  const firstSource = problems.find(
    (problem) => problem.location.kind === LocationKind.source,
  );
  if (
    firstSource !== undefined &&
    firstSource.location.kind === LocationKind.source
  ) {
    return displayFile(firstSource.location.file, cwd);
  }
  const firstDir = problems.find(
    (problem) => problem.location.kind === LocationKind.directory,
  );
  if (
    firstDir !== undefined &&
    firstDir.location.kind === LocationKind.directory
  ) {
    return firstDir.location.dir;
  }
  return 'config';
}

function locationHeader(problem: Problem, cwd: string): string {
  const suffix =
    problem.path.length > 0 ? `${TRIPLE_SPACE}${problem.path}` : '';
  if (problem.location.kind === LocationKind.commandLine) {
    return `command line${suffix}`;
  }
  if (problem.location.kind === LocationKind.directory) {
    return `${problem.location.dir}${suffix}`;
  }
  const file = displayFile(problem.location.file, cwd);
  const line =
    problem.location.line === null ? '' : `:${problem.location.line}`;
  return `${file}${line}${suffix}`;
}

export function problemDetailText(problem: Problem): string {
  if (problem.suggestion === null) return problem.message;
  return `${problem.message}, ${problem.suggestion}`;
}

function problemLines(problem: Problem, cwd: string): StyledLine[] {
  return [
    [segment(`${INDENT}${locationHeader(problem, cwd)}`)],
    [segment(`${DETAIL_INDENT}${problemDetailText(problem)}`, 'red')],
  ];
}

export function renderConfigErrors(
  problems: readonly Problem[],
  options: ConfigErrorRenderOptions,
): StyledLine[] {
  const usageOnly = problems.every(isUsageProblem);
  const heading = usageOnly ? 'Usage error' : 'Config error';
  const sourceLabel = sourceLabelOf(problems, options.cwd);
  const countWord = problems.length === 1 ? 'problem' : 'problems';
  const shown = problems.slice(0, MAX_PROBLEMS_SHOWN);
  const hidden = problems.length - shown.length;
  const closing = usageOnly
    ? `${INDENT}No tests were run. Fix the command line and run again.${TRIPLE_SPACE}exit ${CONFIG_ERROR_EXIT_CODE}`
    : `${INDENT}No tests were run. Fix the config and run again.${TRIPLE_SPACE}exit ${CONFIG_ERROR_EXIT_CODE}`;
  const lines: StyledLine[] = [
    [
      segment(INDENT),
      glyphSegment(options.glyphs, SuiteState.failed),
      segment(' '),
      segment(heading, 'bold'),
      segment(
        `${TRIPLE_SPACE}${sourceLabel}${TRIPLE_SPACE}${problems.length} ${countWord}`,
      ),
    ],
    [],
    ...shown.flatMap((problem) => problemLines(problem, options.cwd)),
  ];
  if (hidden > 0) {
    const word = hidden === 1 ? 'problem' : 'problems';
    lines.push([segment(`${INDENT}+${hidden} more ${word}`)]);
  }
  lines.push([], [segment(closing)]);
  return lines;
}

export const escapeGitHubProperty = (value: string): string =>
  value
    .replaceAll('%', '%25')
    .replaceAll('\r', '%0D')
    .replaceAll('\n', '%0A')
    .replaceAll(':', '%3A')
    .replaceAll(',', '%2C');

export const escapeGitHubData = (value: string): string =>
  value.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');

function githubProblemAnnotation(
  problem: Problem,
  cwd: string,
  title: string,
): string {
  const properties: string[] = [];
  if (problem.location.kind === LocationKind.source) {
    properties.push(
      `file=${escapeGitHubProperty(displayFile(problem.location.file, cwd))}`,
    );
    if (problem.location.line !== null) {
      properties.push(`line=${problem.location.line}`);
    }
  }
  properties.push(`title=${escapeGitHubProperty(title)}`);
  const prefix = problem.path.length > 0 ? `${problem.path}: ` : '';
  const body = escapeGitHubData(`${prefix}${problemDetailText(problem)}`);
  return `::error ${properties.join(',')}::${body}`;
}

export function presentConfigErrors(options: PresentConfigErrorsOptions): void {
  const charset = options.charset ?? charsetFor(options.env, options.platform);
  const glyphs = glyphsFor(charset);
  const painter = painterFor(options.stderr, options.env);
  const lines = renderConfigErrors(options.problems, {
    cwd: options.cwd,
    glyphs: glyphs,
  });
  const fitWidth = options.stderr.isTTY
    ? Math.min(
        MAX_PANEL_WIDTH,
        (options.stderr.columns ?? MAX_PANEL_WIDTH + 1) - 1,
      )
    : null;
  const rendered = lines
    .map((line) =>
      renderStyledLine(
        line,
        painter,
        fitWidth === null
          ? undefined
          : { width: fitWidth, ellipsis: glyphs.ellipsis },
      ),
    )
    .join('\n');
  options.stderr.write(`${rendered}\n`);
  if (options.env.GITHUB_ACTIONS !== GITHUB_ACTIONS_TRUE) return;
  const title = options.problems.every(isUsageProblem)
    ? 'Usage error'
    : 'Config error';
  for (const problem of options.problems) {
    options.stdout.write(
      `${githubProblemAnnotation(problem, options.cwd, title)}\n`,
    );
  }
}
