import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendarSources } from '../src/crawl/sources.ts';

const sources = calendarSources('2026-12-28');
const params = sources.map(source => new URL(source.url).searchParams);

test('requests six months per federation and calendar, plus the previous month', () => {
  assert.equal(sources.length, 26);
  assert.deepEqual([...new Set(params.map(p => p.get('date')))], [
    '2026-11-01', '2026-12-01', '2027-01-01', '2027-02-01', '2027-03-01', '2027-04-01', '2027-05-01',
  ]);
});

test('derives the series name from the requested year', () => {
  const circuits = (month: string) => params.filter(p => p.get('date') === month).map(p => p.get('circuit'));
  assert.deepEqual(circuits('2026-12-01'), [null, '2026_Turnierserie', null, 'TTVN-Race 26']);
  assert.deepEqual(circuits('2027-01-01'), [null, '2027_Turnierserie', null, 'TTVN-Race 27']);
});

test('previous month for open tournaments only, also in January', () => {
  const january = calendarSources('2027-01-01').map(source => new URL(source.url).searchParams);
  const december = january.filter(p => p.get('date') === '2026-12-01');
  assert.deepEqual(december.map(p => [p.get('federation'), p.get('circuit')]), [['WTTV', null], ['TTVN', null]]);
});

test("only next year's series may be missing", () => {
  for (const source of sources) {
    const nextYear = source.url.includes('date=2027');
    assert.equal(source.optional, source.kind !== 'open' && nextYear);
  }
});

test('asks the right host for the right federation', () => {
  for (const source of sources) {
    const url = new URL(source.url);
    assert.equal(url.origin, `https://${source.federation.toLowerCase()}.click-tt.de`);
    assert.equal(url.pathname, '/cgi-bin/WebObjects/nuLigaTTDE.woa/wa/tournamentCalendar');
    assert.equal(url.searchParams.get('federation'), source.federation);
  }
});
