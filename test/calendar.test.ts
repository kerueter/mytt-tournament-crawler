import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCalendar } from '../src/crawl/calendar.ts';
import { fixture } from './helpers.ts';

test('parses series dates', () => {
  const [first, ...rest] = parseCalendar(fixture('calendar-wttv-series'), 'WTTV', 'wttv-cup');
  assert.equal(rest.length, 2);
  assert.deepEqual(
    [first.id, first.title, first.organizer, first.region, first.startDate, first.endDate, first.startTime],
    ['871017', 'andro WTTV-Cup 2027', 'TTSF Glehn', 'Niederrhein', '2027-01-01', '2027-01-01', '09:55'],
  );
  assert.deepEqual([first.freeSpots, first.totalSpots, first.waiting], [13, 16, 0]);
  assert.deepEqual(first.openTo, ['ITTF']);
});

test('parses the waiting list', () => {
  const [first] = parseCalendar(fixture('calendar-ttvn-series'), 'TTVN', 'ttvn-race');
  assert.deepEqual([first.freeSpots, first.totalSpots, first.waiting], [0, 16, 3]);
});

test('parses multi-day open tournaments', () => {
  const [first] = parseCalendar(fixture('calendar-wttv-open'), 'WTTV', 'open');
  assert.deepEqual(
    [first.id, first.organizer, first.startDate, first.endDate, first.startTime, first.freeSpots, first.ageGroups],
    ['831181', 'TTC DJK 1948 Schlich', '2027-01-01', '2027-01-03', null, null, 'Damen/Herren'],
  );
});

test('splits multiple entries in “offen für”', () => {
  const second = parseCalendar(fixture('calendar-wttv-open'), 'WTTV', 'open')[1];
  assert.deepEqual(second.openTo, ['Nordrhein-Westfalen', 'Niedersachsen', 'Bremen', 'Hamburg']);
});

test('builds a complete URL without HTML entities', () => {
  const [first] = parseCalendar(fixture('calendar-wttv-open'), 'WTTV', 'open');
  assert.equal(
    first.url,
    'https://wttv.click-tt.de/cgi-bin/WebObjects/nuLigaTTDE.woa/wa/tournamentCalendarDetail?tournament=831181&federation=WTTV&date=2027-01-01',
  );
});

test('an empty month gives an empty list', () => {
  assert.deepEqual(parseCalendar(fixture('calendar-empty'), 'WTTV', 'wttv-cup'), []);
});

test('fails if the table is missing', () => {
  assert.throws(() => parseCalendar('<html></html>', 'WTTV', 'open'), /table/);
});

test('names a missing column', () => {
  const html = fixture('calendar-wttv-open').replace('Ort (Region)', 'X');
  assert.throws(() => parseCalendar(html, 'WTTV', 'open'), /Ort \(Region\)/);
});

test('fails on an unreadable date', () => {
  const html = fixture('calendar-wttv-series').replace('Fr. 01.01.2027 09:55 Uhr', 'demnächst');
  assert.throws(() => parseCalendar(html, 'WTTV', 'wttv-cup'), /demnächst/);
});

test('fails on a link to another host', () => {
  const html = fixture('calendar-wttv-open').replace('href="/cgi-bin', 'href="https://example.org/cgi-bin');
  assert.throws(() => parseCalendar(html, 'WTTV', 'open'), /URL/);
});
