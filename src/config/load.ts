import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  isMap,
  isNode,
  isScalar,
  isSeq,
  LineCounter,
  parseDocument,
  type Pair,
  type YAMLError,
} from 'yaml';
import {
  dottedPath,
  failed,
  LocationKind,
  SourceLines,
  succeeded,
  type Outcome,
  type PathSegment,
  type Problem,
} from './problems.ts';

export interface LoadedConfig {
  readonly file: string;
  readonly dir: string;
  readonly data: unknown;
  readonly source: SourceLines;
}

interface LineEntry {
  readonly path: string;
  readonly line: number;
}

function startOffset(node: unknown): number | null {
  if (!isNode(node)) return null;
  return node.range?.[0] ?? null;
}

class LineCollector {
  readonly #counter: LineCounter;

  constructor(counter: LineCounter) {
    this.#counter = counter;
  }

  entriesOf(node: unknown, segments: readonly PathSegment[]): LineEntry[] {
    if (isMap(node)) {
      return node.items.flatMap((pair) => this.#pairEntries(pair, segments));
    }
    if (isSeq(node)) {
      return node.items.flatMap((item, index) =>
        this.#nodeEntries(item, [...segments, index]),
      );
    }
    return [];
  }

  #pairEntries(
    pair: Pair<unknown, unknown>,
    segments: readonly PathSegment[],
  ): LineEntry[] {
    if (!isScalar(pair.key)) return [];
    const keySegments = [...segments, String(pair.key.value)];
    const nested = this.entriesOf(pair.value, keySegments);
    const keyStart = startOffset(pair.key);
    if (keyStart === null) return nested;
    return [this.#entry(keySegments, keyStart), ...nested];
  }

  #nodeEntries(node: unknown, segments: readonly PathSegment[]): LineEntry[] {
    const nested = this.entriesOf(node, segments);
    const nodeStart = startOffset(node);
    if (nodeStart === null) return nested;
    return [this.#entry(segments, nodeStart), ...nested];
  }

  #entry(segments: readonly PathSegment[], offset: number): LineEntry {
    return {
      path: dottedPath(segments),
      line: this.#counter.linePos(offset).line,
    };
  }
}

const POSITION_SUFFIX = / at line \d+, column \d+:?$/;
const FIRST_LINE = /^.*/;

const conciseMessage = (error: YAMLError): string =>
  (FIRST_LINE.exec(error.message)?.[0] ?? error.message).replace(
    POSITION_SUFFIX,
    '',
  );

const syntaxProblem = (file: string, error: YAMLError): Problem => ({
  location: {
    kind: LocationKind.source,
    file: file,
    line: error.linePos?.[0].line ?? null,
  },
  path: '',
  message: conciseMessage(error),
  suggestion: null,
});

const lineMap = (entries: readonly LineEntry[]): Map<string, number> =>
  new Map(entries.map((entry) => [entry.path, entry.line]));

export function parseConfig(file: string, text: string): Outcome<LoadedConfig> {
  const counter = new LineCounter();
  const document = parseDocument(text, { lineCounter: counter });
  if (document.errors.length > 0) {
    return failed(document.errors.map((error) => syntaxProblem(file, error)));
  }
  const entries = new LineCollector(counter).entriesOf(document.contents, []);
  return succeeded({
    file: file,
    dir: path.dirname(file),
    data: document.toJS(),
    source: new SourceLines(file, lineMap(entries)),
  });
}

export const loadConfig = (file: string): Outcome<LoadedConfig> =>
  parseConfig(file, readFileSync(file, 'utf8'));
