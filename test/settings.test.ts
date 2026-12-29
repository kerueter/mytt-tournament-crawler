import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_FILTERS, loadFilters, parseTtr } from '../src/shared/settings.ts';

test('defaults', () => {
  assert.deepEqual(DEFAULT_FILTERS, {
    regions: ['Münsterland', 'Ostwestfalen-Nord', 'Osnabrück-Stadt', 'Osnabrück-Land'],
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    kinds: ['wttv-cup', 'ttvn-race', 'open'],
    hideFull: false,
    ttr: null,
  });
});

test('parseTtr only accepts sensible values', () => {
  assert.equal(parseTtr('1580'), 1580);
  assert.equal(parseTtr(' 1580 '), 1580);
  for (const input of ['', 'abc', '0', '99999', '-5', '1580,5', '1e3']) assert.equal(parseTtr(input), null, input);
});

test('restores saved filters', () => {
  const saved = { regions: ['Köln'], weekdays: [6], kinds: ['open'], hideFull: true, ttr: 1580 };
  assert.deepEqual(loadFilters(JSON.stringify(saved)), saved);
});

test('an empty selection stays empty', () => {
  assert.deepEqual(loadFilters('{"regions":[],"weekdays":[],"kinds":[]}').regions, []);
});

test('unusable settings fall back to the defaults', () => {
  for (const raw of [null, '', '{kaputt', '[]', 'null', '5', '{"regions":5}']) {
    assert.deepEqual(loadFilters(raw), DEFAULT_FILTERS, String(raw));
  }
});

test('replaces an invalid field and keeps valid ones', () => {
  const filters = loadFilters('{"regions":["Köln"],"weekdays":[1,9],"kinds":["alt"],"hideFull":"ja","ttr":"1580"}');
  assert.deepEqual(filters, { ...DEFAULT_FILTERS, regions: ['Köln'] });
});

test('loaded defaults are a copy', () => {
  loadFilters(null).regions.push('Köln');
  assert.ok(!DEFAULT_FILTERS.regions.includes('Köln'));
});
