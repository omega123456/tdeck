import path from 'node:path';
import { expect, test } from 'vitest';
import { loadPlugin, pluginFile } from '../../src/plugins/load.ts';
import { Registries } from '../../src/plugins/registry.ts';
import { projectWith, type ProjectFiles } from '../config/project.ts';

const registeringPlugin = (reporterName: string): string =>
  [
    'export default (registrars) => {',
    `  registrars.reporters.register({ name: '${reporterName}', create: () => ({}) });`,
    '};',
    '',
  ].join('\n');

const packageFiles = (
  name: string,
  manifest: Record<string, unknown>,
  entries: readonly string[],
): ProjectFiles => ({
  [`node_modules/${name}/package.json`]: JSON.stringify({
    name: name,
    type: 'module',
    ...manifest,
  }),
  ...Object.fromEntries(
    entries.map((entry) => [
      `node_modules/${name}/${entry}`,
      registeringPlugin(entry),
    ]),
  ),
});

test('a plugin file relative to the config is imported and its registrations applied', async () => {
  const root = projectWith({ 'plugins/slack.mjs': registeringPlugin('slack') });
  const registries = new Registries();
  await loadPlugin({
    specifier: './plugins/slack.mjs',
    configDir: root,
    registrars: registries,
  });
  expect(registries.reporters.names()).toEqual(['slack']);
});

test('a TypeScript plugin file in the project loads', async () => {
  const root = projectWith({
    'tdeck-plugin.ts': [
      'interface Registrars { reporters: { register(entry: unknown): void } }',
      'export default (registrars: Registrars): void => {',
      "  registrars.reporters.register({ name: 'typed', create: () => ({}) });",
      '};',
      '',
    ].join('\n'),
  });
  const registries = new Registries();
  await loadPlugin({
    specifier: './tdeck-plugin.ts',
    configDir: root,
    registrars: registries,
  });
  expect(registries.reporters.has('typed')).toBe(true);
});

test('a package plugin is found by walking up node_modules from the config dir', async () => {
  const root = projectWith({
    ...packageFiles('tdeck-plugin-slack', { main: 'main.mjs' }, ['main.mjs']),
    'packages/app/.keep': '',
  });
  const registries = new Registries();
  await loadPlugin({
    specifier: 'tdeck-plugin-slack',
    configDir: path.join(root, 'packages', 'app'),
    registrars: registries,
  });
  expect(registries.reporters.names()).toEqual(['main.mjs']);
});

test('package entries are tried in exports import, exports default, string exports, module, main order', () => {
  const root = projectWith({
    ...packageFiles(
      'with-import',
      {
        exports: { '.': { import: './esm.mjs', default: './default.mjs' } },
        main: 'main.mjs',
      },
      ['esm.mjs', 'default.mjs', 'main.mjs'],
    ),
    ...packageFiles(
      'missing-import',
      {
        exports: { '.': { import: './gone.mjs', default: './default.mjs' } },
      },
      ['default.mjs'],
    ),
    ...packageFiles(
      'nested-import',
      { exports: { '.': { import: { default: './nested.mjs' } } } },
      ['nested.mjs'],
    ),
    ...packageFiles('dot-string', { exports: { '.': './dot.mjs' } }, [
      'dot.mjs',
    ]),
    ...packageFiles('sugar', { exports: { import: './sugar.mjs' } }, [
      'sugar.mjs',
    ]),
    ...packageFiles(
      'string-exports',
      { exports: './string.mjs', module: './module.mjs' },
      ['string.mjs', 'module.mjs'],
    ),
    ...packageFiles(
      'with-module',
      {
        exports: { './sub': './sub.mjs' },
        module: './module.mjs',
        main: 'main.mjs',
      },
      ['module.mjs', 'main.mjs'],
    ),
  });
  const entryOf = (name: string) =>
    path.relative(
      path.join(root, 'node_modules', name),
      pluginFile(name, root),
    );
  expect(entryOf('with-import')).toBe('esm.mjs');
  expect(entryOf('missing-import')).toBe('default.mjs');
  expect(entryOf('nested-import')).toBe('nested.mjs');
  expect(entryOf('dot-string')).toBe('dot.mjs');
  expect(entryOf('sugar')).toBe('sugar.mjs');
  expect(entryOf('string-exports')).toBe('string.mjs');
  expect(entryOf('with-module')).toBe('module.mjs');
});

test('a TypeScript entry under node_modules is rejected explicitly', () => {
  const root = projectWith({
    'node_modules/ts-plugin/package.json': JSON.stringify({ main: 'index.ts' }),
    'node_modules/ts-plugin/index.ts': 'export default () => undefined;\n',
  });
  expect(() => pluginFile('ts-plugin', root)).toThrow(
    'plugin "ts-plugin" is TypeScript inside node_modules, where Node does not strip types; the package must ship JavaScript',
  );
  expect(() => pluginFile('./node_modules/ts-plugin/index.ts', root)).toThrow(
    'TypeScript inside node_modules',
  );
});

test('missing files, packages and entries are reported', () => {
  const root = projectWith({
    'node_modules/no-entry/package.json': JSON.stringify({ main: 'gone.js' }),
    'node_modules/bad-manifest/package.json': JSON.stringify({ main: 5 }),
  });
  expect(() => pluginFile('./missing.mjs', root)).toThrow(
    `no plugin file at ${path.join(root, 'missing.mjs')}`,
  );
  expect(() => pluginFile('not-installed', root)).toThrow(
    `package "not-installed" is not installed in ${root} or above`,
  );
  expect(() => pluginFile('no-entry', root)).toThrow(
    'package "no-entry" has no entry file to import',
  );
  expect(() => pluginFile('bad-manifest', root)).toThrow(
    'package "bad-manifest" has an invalid package.json',
  );
});

test('a module without a default export function is rejected', async () => {
  const root = projectWith({ 'named.mjs': 'export const plugin = 1;\n' });
  await expect(
    loadPlugin({
      specifier: './named.mjs',
      configDir: root,
      registrars: new Registries(),
    }),
  ).rejects.toThrow('plugin "./named.mjs" has no default export function');
});
