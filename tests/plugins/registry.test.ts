import { expect, test } from 'vitest';
import {
  DuplicateRegistrationError,
  Registries,
  Registry,
} from '../../src/plugins/registry.ts';
import {
  fakeCoverageAdapter,
  fakeReporter,
  fakeVitestPreset,
} from '../fakes.ts';

test('a registry lists names in registration order and finds entries by name', () => {
  const registry = new Registry<{ readonly name: string }>('reporter');
  registry.register({ name: 'live' });
  registry.register({ name: 'plain' });
  expect(registry.names()).toEqual(['live', 'plain']);
  expect(registry.values()).toEqual([{ name: 'live' }, { name: 'plain' }]);
  expect(registry.has('plain')).toBe(true);
  expect(registry.get('live')).toEqual({ name: 'live' });
  expect(registry.get('missing')).toBeUndefined();
});

test('registering a duplicate name is rejected with the kind and name', () => {
  const registries = new Registries();
  registries.presets.register(fakeVitestPreset);
  expect(() => registries.presets.register(fakeVitestPreset)).toThrow(
    new DuplicateRegistrationError('preset', 'vitest'),
  );
  expect(() => registries.presets.register(fakeVitestPreset)).toThrow(
    'preset "vitest" is already registered',
  );
});

test('each of the five registries is independent', () => {
  const registries = new Registries();
  registries.reporters.register(fakeReporter('lcov'));
  registries.coverageAdapters.register(fakeCoverageAdapter('lcov', ['lines']));
  expect(registries.reporters.names()).toEqual(['lcov']);
  expect(registries.coverageAdapters.names()).toEqual(['lcov']);
  expect(registries.resultAdapters.names()).toEqual([]);
  expect(registries.presets.names()).toEqual([]);
  expect(registries.detectors.names()).toEqual([]);
});
