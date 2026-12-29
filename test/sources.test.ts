import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendarSources } from '../src/crawl/sources.ts';

const sources = calendarSources('2026-12-28');
const params = sources.map(source => new URL(source.url).searchParams);

test('fragt sechs Monate je Verband und Kalender ab', () => {
  assert.equal(sources.length, 24);
  assert.deepEqual([...new Set(params.map(p => p.get('date')))], [
    '2026-12-01', '2027-01-01', '2027-02-01', '2027-03-01', '2027-04-01', '2027-05-01',
  ]);
});

test('bildet den Seriennamen aus dem abgefragten Jahr', () => {
  const circuits = (month: string) => params.filter(p => p.get('date') === month).map(p => p.get('circuit'));
  assert.deepEqual(circuits('2026-12-01'), [null, '2026_Turnierserie', null, 'TTVN-Race 26']);
  assert.deepEqual(circuits('2027-01-01'), [null, '2027_Turnierserie', null, 'TTVN-Race 27']);
});

test('nur Serien des Folgejahres dürfen fehlen', () => {
  for (const source of sources) {
    const nextYear = source.url.includes('date=2027');
    assert.equal(source.optional, source.kind !== 'open' && nextYear);
  }
});

test('fragt den richtigen Server mit dem richtigen Verband', () => {
  for (const source of sources) {
    const url = new URL(source.url);
    assert.equal(url.origin, `https://${source.federation.toLowerCase()}.click-tt.de`);
    assert.equal(url.pathname, '/cgi-bin/WebObjects/nuLigaTTDE.woa/wa/tournamentCalendar');
    assert.equal(url.searchParams.get('federation'), source.federation);
  }
});
