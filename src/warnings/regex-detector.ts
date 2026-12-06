import { check, pipe, strictObject, string } from 'valibot';
import { textLines } from '../adapters/failure-text.ts';
import type { FileWarning } from '../model/warning.ts';
import {
  defineDetector,
  REGEX_DETECTOR,
  type FileOutput,
} from '../plugins/contracts.ts';

export const DEFAULT_WARNING_LABEL = 'warning';

function isValidPattern(source: string): boolean {
  try {
    new RegExp(source);
    return true;
  } catch {
    return false;
  }
}

const RegexOptions = strictObject({
  pattern: pipe(string(), check(isValidPattern, 'expected a valid regex')),
});

function fileWarnings(output: FileOutput, pattern: RegExp): FileWarning[] {
  const matches = textLines(output.output).filter((line) => pattern.test(line));
  const firstMessage = matches.at(0);
  if (firstMessage === undefined) return [];
  return [
    { file: output.file, count: matches.length, firstMessage: firstMessage },
  ];
}

function mergedByFile(outputs: readonly FileOutput[]): FileOutput[] {
  const byFile = Map.groupBy(outputs, (output) => output.file);
  return [...byFile].map(([file, entries]) => ({
    file: file,
    output: entries.map((entry) => entry.output).join('\n'),
  }));
}

export const regexDetector = defineDetector({
  name: REGEX_DETECTOR,
  optionsSchema: RegexOptions,
  defaultLabel: DEFAULT_WARNING_LABEL,
  detect: ({ outputs, options }) => {
    const pattern = new RegExp(options.pattern);
    return mergedByFile(outputs).flatMap((output) =>
      fileWarnings(output, pattern),
    );
  },
});
