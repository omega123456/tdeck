import { expect, test } from 'vitest';
import {
  formatVersion,
  installLine,
  parseVersion,
  readPackageVersion,
  releaseNotes,
  replacePackageVersion,
  resolveNextVersion,
} from '../../scripts/release-version.ts';

const CURRENT = { major: 1, minor: 4, patch: 2 };

const PACKAGE_JSON = `{
  "name": "tdeck",
  "version": "1.4.2",
  "dependencies": {
    "nested": { "version": "9.9.9" }
  }
}
`;

test('versions parse from MAJOR.MINOR.PATCH only', () => {
  expect(parseVersion(' 1.4.2 ')).toEqual(CURRENT);
  expect(parseVersion('v1.4.2')).toBeNull();
  expect(parseVersion('1.4')).toBeNull();
  expect(formatVersion(CURRENT)).toBe('1.4.2');
});

test('bump kinds reset the lower parts and exact versions pass through', () => {
  expect(resolveNextVersion(CURRENT, 'major')).toEqual({
    major: 2,
    minor: 0,
    patch: 0,
  });
  expect(resolveNextVersion(CURRENT, ' minor ')).toEqual({
    major: 1,
    minor: 5,
    patch: 0,
  });
  expect(resolveNextVersion(CURRENT, 'patch')).toEqual({
    major: 1,
    minor: 4,
    patch: 3,
  });
  expect(resolveNextVersion(CURRENT, '3.0.1')).toEqual({
    major: 3,
    minor: 0,
    patch: 1,
  });
  expect(resolveNextVersion(CURRENT, 'toString')).toBeNull();
});

test('only the top-level package.json version is read and replaced', () => {
  expect(readPackageVersion(PACKAGE_JSON)).toBe('1.4.2');
  expect(replacePackageVersion(PACKAGE_JSON, '1.5.0')).toBe(
    PACKAGE_JSON.replace('"version": "1.4.2"', '"version": "1.5.0"'),
  );
  expect(() => replacePackageVersion('{}\n', '1.5.0')).toThrow(
    'package.json has no top-level "version" field',
  );
});

test('release notes always end with the install line', () => {
  expect(installLine('1.5.0')).toBe(
    'Install with `pnpm add -D github:omega123456/tdeck#1.5.0`.',
  );
  expect(releaseNotes('  ', '1.5.0')).toBe(`${installLine('1.5.0')}\n`);
  expect(releaseNotes('- Faster runs\n', '1.5.0')).toBe(
    `- Faster runs\n\n${installLine('1.5.0')}\n`,
  );
});
