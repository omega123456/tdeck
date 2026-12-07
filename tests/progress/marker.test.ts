import { expect, test } from 'vitest';
import {
  countReading,
  phaseReading,
  plainLine,
} from '../../src/model/progress.ts';
import {
  markerLine,
  MarkerProgressReader,
  PROGRESS_MARKER,
} from '../../src/progress/marker.ts';

const DONE = 3;
const TOTAL = 12;

const reader = new MarkerProgressReader();

test('the marker prefix is the documented protocol', () => {
  expect(PROGRESS_MARKER).toBe('@@tdeck-progress ');
});

test('count markers carry done and an optional total, phase markers carry text', () => {
  expect(markerLine(countReading({ done: DONE, total: TOTAL }))).toBe(
    '@@tdeck-progress {"done":3,"total":12}\n',
  );
  expect(markerLine(countReading({ done: DONE, total: null }))).toBe(
    '@@tdeck-progress {"done":3}\n',
  );
  expect(markerLine(phaseReading('building'))).toBe(
    '@@tdeck-progress {"phase":"building"}\n',
  );
});

test('the reader turns marker lines back into readings', () => {
  expect(reader.read('@@tdeck-progress {"done":3,"total":12}')).toEqual({
    text: '',
    reading: countReading({ done: DONE, total: TOTAL }),
  });
  expect(reader.read('@@tdeck-progress {"done":3}')).toEqual({
    text: '',
    reading: countReading({ done: DONE, total: null }),
  });
  expect(reader.read('@@tdeck-progress {"phase":"linking"}')).toEqual({
    text: '',
    reading: phaseReading('linking'),
  });
});

test('a marker inside a mixed line is stripped from the text', () => {
  expect(reader.read('...F.@@tdeck-progress {"done":3}')).toEqual({
    text: '...F.',
    reading: countReading({ done: DONE, total: null }),
  });
});

test('lines without a valid marker pass through unchanged', () => {
  expect(reader.read('PASS src/app.test.ts')).toEqual(
    plainLine('PASS src/app.test.ts'),
  );
  expect(reader.read('@@tdeck-progress not json')).toEqual(
    plainLine('@@tdeck-progress not json'),
  );
  expect(reader.read('@@tdeck-progress {"done":"three"}')).toEqual(
    plainLine('@@tdeck-progress {"done":"three"}'),
  );
});

test('a written marker line reads back to the same reading', () => {
  const reading = countReading({ done: DONE, total: TOTAL });
  expect(reader.read(markerLine(reading).trimEnd()).reading).toEqual(reading);
  const withFile = countReading({
    done: DONE,
    total: TOTAL,
    file: 'a.test.ts',
  });
  expect(reader.read(markerLine(withFile).trimEnd()).reading).toEqual(withFile);
});

test('count markers carry an optional file that defaults to null', () => {
  expect(
    markerLine(countReading({ done: DONE, total: TOTAL, file: 'a.test.ts' })),
  ).toBe('@@tdeck-progress {"done":3,"total":12,"file":"a.test.ts"}\n');
  expect(
    reader.read('@@tdeck-progress {"done":3,"file":"src/a.test.ts"}').reading,
  ).toEqual(countReading({ done: DONE, total: null, file: 'src/a.test.ts' }));
  expect(reader.read('@@tdeck-progress {"done":3}').reading).toEqual({
    kind: 'count',
    done: DONE,
    total: null,
    file: null,
  });
});
