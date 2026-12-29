import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDetail } from '../src/crawl/detail.ts';
import { fixture } from './helpers.ts';

interface Page {
  name?: string;
  ttr?: string;
  when?: string;
  players?: string;
  deadline?: string;
  type?: string;
}

/** Detail page with one class and one deadline. */
function page({
  name = 'Erwachsene Einzel',
  ttr = '0 bis 3000',
  when = 'Fr. 01.01. 18:00 Uhr',
  players = 'Teilnehmer',
  deadline = '31.12.2026 22:00',
  type = 'offenes Turnier',
}: Page = {}): string {
  return `<p>Turnierart:&nbsp;${type}</p>
    <table class="result-set">
      <tr><th>Konkurrenzen</th><th>Q-TTR</th><th>offen für</th><th>Termin</th><th>TTR</th><th>Teilnehmer</th><th>Ergebnisse</th></tr>
      <tr><td><b>${name}</b></td><td>${ttr}</td><td>ITTF</td><td>${when}</td><td>ja</td><td>${players}</td><td>-</td></tr>
    </table>
    <ul><li>Meldeschluss: ${deadline}</li></ul>`;
}

const oneDay = (options: Page) => parseDetail(page(options), '2027-01-01', '2027-01-01');

test('parses only adult classes with TTR limits', () => {
  const d = parseDetail(fixture('detail-schledehausen'), '2027-01-01', '2027-01-03');
  assert.equal(d.type, 'open');
  assert.equal(d.deadline, '2026-12-31T22:00');
  assert.deepEqual(d.classes!.map(c => [c.name, c.ttrMin, c.ttrMax, c.start]), [
    ['Erwachsene Einzel', 0, 1300, '2027-01-03T14:00'],
    ['Erwachsene Einzel', 0, 1850, '2027-01-01T18:30'],
    ['Erwachsene Einzel', 0, 1450, '2027-01-02T10:30'],
    ['Erwachsene Einzel', 0, 1700, '2027-01-02T17:00'],
    ['Erwachsene Einzel', 0, 1600, '2027-01-03T11:30'],
  ]);
});

test('drops doubles if there are singles', () => {
  const d = parseDetail(fixture('detail-schlich'), '2027-01-01', '2027-01-03');
  assert.ok(d.classes!.every(c => !c.name.includes('Doppel')));
  assert.deepEqual([d.classes![0].ttrMin, d.classes![0].ttrMax], [1601, 3000]);
});

test('keeps doubles and teams if there are no singles', () => {
  for (const name of ['Erwachsene Doppel', 'Erwachsene Mannschaft']) {
    assert.deepEqual(oneDay({ name }).classes!.map(c => c.name), [name]);
  }
});

test('keeps classes without an age group in the name', () => {
  for (const name of ['Damen Einzel', 'Vorgabe-Turnier', 'Hartbat']) {
    assert.deepEqual(oneDay({ name }).classes!.map(c => c.name), [name]);
  }
});

test('only youth or senior classes: empty list instead of unknown', () => {
  for (const name of ['Jugend 19 Einzel', 'Mädchen 13 Einzel', 'Seniorinnen 40 Einzel', 'Junioren 16 bis 22 (U22m) Einzel']) {
    assert.deepEqual(oneDay({ name }).classes, []);
  }
});

test('assigns classes to the right year around New Year', () => {
  const start = (when: string) => parseDetail(page({ when }), '2026-12-30', '2027-01-02').classes![0].start;
  assert.equal(start('Mi. 30.12. 18:00 Uhr'), '2026-12-30T18:00');
  assert.equal(start('Sa. 02.01. 10:00 Uhr'), '2027-01-02T10:00');
});

test('table without rows: classes unknown', () => {
  const html = page().replace(/<tr><td>.*<\/tr>/, '');
  assert.equal(parseDetail(html, '2027-01-01', '2027-01-01').classes, null);
});

test('unreadable class date: classes unknown', () => {
  assert.equal(oneDay({ when: 'nach Absprache' }).classes, null);
});

test('takes only the date from the deadline', () => {
  const deadline = (value: string) => oneDay({ deadline: value }).deadline;
  assert.equal(deadline('31.12.2026 22:00 / Meldung an: name@example.org oder +4900000'), '2026-12-31T22:00');
  assert.equal(deadline('Meldeschluss war am 28.12.2026'), '2026-12-28T23:59');
  assert.equal(deadline('s. Einladung vom 01.12.2026'), null);
});

test('understands other notations of the limit', () => {
  const cls = (ttr: string) => oneDay({ ttr }).classes![0];
  assert.deepEqual([cls('bis 2000').ttrMin, cls('bis 2000').ttrMax, cls('bis 2000').ttrText], [0, 2000, null]);
  assert.deepEqual([cls('1. BK, 2. und 1. BL').ttrMax, cls('1. BK, 2. und 1. BL').ttrText], [null, '1. BK, 2. und 1. BL']);
});

test('no limit without a Q-TTR column', () => {
  const html = page().replace('<th>Q-TTR</th>', '').replace('<td>0 bis 3000</td>', '');
  const [cls] = parseDetail(html, '2027-01-01', '2027-01-01').classes!;
  assert.deepEqual([cls.ttrMin, cls.ttrMax, cls.ttrText], [null, null, null]);
});

test('detects full classes', () => {
  assert.equal(oneDay({ players: '0 freie Plätze' }).classes![0].full, true);
  assert.equal(oneDay({ players: '10 freie Plätze' }).classes![0].full, false);
  assert.equal(oneDay({ players: 'unbeschränkt' }).classes![0].full, false);
});

test('detects qualifying tournaments', () => {
  assert.equal(oneDay({ type: 'weiterführendes Turnier' }).type, 'qualifying');
  assert.equal(oneDay({ type: 'something new' }).type, 'unknown');
});

test('an unreadable page gives “unknown” instead of an error', () => {
  assert.deepEqual(parseDetail('<html></html>', '2027-01-01', '2027-01-01'), {
    type: 'unknown',
    classes: null,
    deadline: null,
  });
});
