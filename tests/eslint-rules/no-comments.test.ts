import path from 'node:path';
import { ESLint } from 'eslint';
import { expect, test } from 'vitest';

const REPOSITORY_ROOT = path.join(import.meta.dirname, '..', '..');
const FIXTURE_FILE = path.join(REPOSITORY_ROOT, 'src', 'fixture.ts');
const NO_COMMENTS_RULE = 'local/no-comments';

async function noCommentsMessages(code: string) {
  const eslint = new ESLint({ cwd: REPOSITORY_ROOT });
  const [result] = await eslint.lintText(code, { filePath: FIXTURE_FILE });
  return result.messages.filter(
    (message) => message.ruleId === NO_COMMENTS_RULE,
  );
}

test('line and block comments are rejected', async () => {
  const messages = await noCommentsMessages(
    [
      'export const answer = 42; // the answer',
      '/* explains nothing */',
      'export const other = answer;',
      '',
    ].join('\n'),
  );
  expect(messages.map((message) => ({ line: message.line }))).toEqual([
    { line: 1 },
    { line: 2 },
  ]);
});

test('a shebang is not a comment', async () => {
  const messages = await noCommentsMessages(
    ['#!/usr/bin/env node', "export const run = 'main';", ''].join('\n'),
  );
  expect(messages).toEqual([]);
});
