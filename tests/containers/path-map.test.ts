import { expect, test } from 'vitest';
import { PathMap } from '../../src/containers/path-map.ts';

const PROJECT = '/host/project';

const projectMap = (): PathMap =>
  new PathMap({
    mounts: [{ host: PROJECT, container: '/app' }],
    shadowed: ['/app/node_modules'],
  });

test('host paths inside a mount map to the container side, others do not map', () => {
  const paths = projectMap();
  expect(paths.toContainer(PROJECT)).toBe('/app');
  expect(paths.toContainer('/host/project/test-results/unit.xml')).toBe(
    '/app/test-results/unit.xml',
  );
  expect(paths.toContainer('/host/project2/file.ts')).toBeNull();
  expect(paths.toContainer('/elsewhere/file.ts')).toBeNull();
});

test('paths hidden by a volume never map in either direction', () => {
  const paths = projectMap();
  expect(paths.toContainer('/host/project/node_modules/tdeck/x.js')).toBeNull();
  expect(paths.toHost('/app/node_modules/vitest/index.js')).toBe(
    '/app/node_modules/vitest/index.js',
  );
});

test('container paths map back to host paths and other paths stay as they are', () => {
  const paths = projectMap();
  expect(paths.toHost('/app/tests/FooTest.php')).toBe(
    '/host/project/tests/FooTest.php',
  );
  expect(paths.toHost('tests/FooTest.php')).toBe('tests/FooTest.php');
  expect(paths.toHost('/usr/lib/node/x.js')).toBe('/usr/lib/node/x.js');
  expect(paths.toHost('/application/x.js')).toBe('/application/x.js');
});

test('the most specific mount wins, and an explicit mount wins a tie', () => {
  const paths = new PathMap({
    mounts: [
      { host: '/host/project/public', container: '/srv/public' },
      { host: PROJECT, container: '/app' },
      { host: PROJECT, container: '/ignored' },
    ],
    shadowed: [],
  });
  expect(paths.toContainer('/host/project/public/index.php')).toBe(
    '/srv/public/index.php',
  );
  expect(paths.toContainer('/host/project/src/a.ts')).toBe('/app/src/a.ts');
  expect(paths.toHost('/srv/public/index.php')).toBe(
    '/host/project/public/index.php',
  );
});

test('an explicit mount onto a volume target makes that path visible again', () => {
  const paths = projectMap().withMount({
    host: '/host/cache/node_modules',
    container: '/app/node_modules',
  });
  expect(paths.toContainer('/host/cache/node_modules/vitest/x.js')).toBe(
    '/app/node_modules/vitest/x.js',
  );
  expect(paths.toHost('/app/node_modules/vitest/x.js')).toBe(
    '/host/cache/node_modules/vitest/x.js',
  );
});

test('host paths embedded in arguments are rewritten to container paths', () => {
  const paths = projectMap();
  expect(
    paths.rewriteText('--outputFile.junit=/host/project/test-results/u.xml'),
  ).toBe('--outputFile.junit=/app/test-results/u.xml');
  expect(
    paths.rewriteText('--reporter=dot,json,/host/project/r/playwright.js'),
  ).toBe('--reporter=dot,json,/app/r/playwright.js');
  expect(paths.rewriteText('--root=/host/project2/x')).toBe(
    '--root=/host/project2/x',
  );
  expect(paths.rewriteText('--out=/host/project/node_modules/x')).toBe(
    '--out=/host/project/node_modules/x',
  );
  expect(paths.rewriteText('run')).toBe('run');
});

test('a whole argument that is a mapped path is rewritten even with spaces', () => {
  const paths = new PathMap({
    mounts: [{ host: '/host/my project', container: '/app' }],
    shadowed: [],
  });
  expect(paths.rewriteText('/host/my project/test results/u.xml')).toBe(
    '/app/test results/u.xml',
  );
});

test('the identity map leaves every path untouched', () => {
  const paths = PathMap.identity();
  expect(paths.toHost('/app/x.ts')).toBe('/app/x.ts');
  expect(paths.toContainer('/host/project/x.ts')).toBeNull();
  expect(paths.rewriteText('--out=/host/project/x')).toBe(
    '--out=/host/project/x',
  );
});
