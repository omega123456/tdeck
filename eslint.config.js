import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { noComments } from './eslint-rules/no-comments.js';

const CONVENTION_FILES = [
  'src/**/*.ts',
  'tests/**/*.ts',
  'scripts/**/*.ts',
  'examples/**/*.ts',
  'eslint-rules/**/*.js',
];

const localPlugin = { rules: { 'no-comments': noComments } };

export default defineConfig(
  globalIgnores([
    'dist/',
    'coverage/',
    'test-results/',
    '.agent/',
    '.claude/',
    '.pi/',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { globals: globals.node },
  },
  {
    files: CONVENTION_FILES,
    plugins: { local: localPlugin },
    rules: {
      'local/no-comments': 'error',
      'id-length': ['error', { min: 2, properties: 'never' }],
      'no-magic-numbers': 'off',
      '@typescript-eslint/no-magic-numbers': [
        'error',
        {
          ignore: [0, 1, -1],
          ignoreArrayIndexes: true,
          ignoreDefaultValues: true,
          ignoreEnums: true,
          ignoreNumericLiteralTypes: true,
          ignoreReadonlyClassProperties: true,
          ignoreTypeIndexes: true,
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSNonNullExpression',
          message: 'Narrow the value with a guard instead of asserting it.',
        },
        {
          selector:
            'TSAsExpression:not([typeAnnotation.typeName.name="const"]), TSTypeAssertion',
          message: 'Get the value in the right shape at its source.',
        },
        {
          selector: 'SwitchStatement',
          message: 'Branch on a key through a lookup table.',
        },
        {
          selector: 'IfStatement[alternate]',
          message:
            'Return early with a guard clause instead of an else branch.',
        },
      ],
      'no-nested-ternary': 'error',
      'max-depth': ['error', 2],
      'max-lines-per-function': ['error', 60],
      'max-lines': ['error', 400],
      complexity: ['error', 10],
      'object-shorthand': ['error', 'consistent'],
      'max-params': ['error', 3],
    },
  },
);
