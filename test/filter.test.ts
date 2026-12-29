import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDetail } from '../src/crawl/detail.ts';
import { regionOptions, restriction, selectCards } from '../src/shared/filter.ts';
import { DEFAULT_FILTERS, type Filters } from '../src/shared/settings.ts';
import type { PlayClass, Tournament } from '../src/shared/types.ts';
import { fixture } from './helpers.ts';

const NOW = '2026-12-28T12:00';

const open: Tournament = {
  id: '866240', federation: 'TTVN', kind: 'open',
  title: '50. Goldener Schläger von Schledehausen', organizer: 'SV 28 Wissingen',
  region: 'Osnabrück-Land', openTo: ['ITTF'],
  startDate: '2027-01-01', endDate: '2027-01-03', startTime: null,
  freeSpots: null, totalSpots: null, waiting: null,
  classes: parseDetail(fixture('detail-schledehausen'), '2027-01-01', '2027-01-03').classes,
  deadline: '2026-12-31T22:00', url: 'https://ttvn.click-tt.de/',
};
const series: Tournament = {
  ...open, id: '1', federation: 'WTTV', kind: 'wttv-cup', title: 'andro WTTV-Cup 2027', region: 'Münsterland',
  startDate: '2027-01-01', endDate: '2027-01-01', startTime: '20:00',
  freeSpots: 13, totalSpots: 16, waiting: 0, classes: null, deadline: null,
};
const select = (all: Tournament[], filters: Partial<Filters> = {}, now = NOW) =>
  selectCards(all, { ...DEFAULT_FILTERS, ...filters }, now);
const limits = (classes: PlayClass[] | null) => classes?.map(c => c.ttrMax);

test('TTR 1580 zeigt nur passende Klassen, nach Termin sortiert', () => {
  const [card] = select([open], { ttr: 1580 });
  assert.deepEqual(limits(card.classes), [1850, 1700, 1600]);
  assert.equal(card.day, '2027-01-01');
  assert.equal(card.time, '18:30');
});

test('Grenzen sind eingeschlossen', () => {
  assert.deepEqual(limits(select([open], { ttr: 1600 })[0].classes), [1850, 1700, 1600]);
  assert.deepEqual(limits(select([open], { ttr: 1601 })[0].classes), [1850, 1700]);
  const from1601 = { ...open, classes: [{ ...open.classes![0], ttrMin: 1601, ttrMax: 3000 }] };
  assert.equal(select([from1601], { ttr: 1601 }).length, 1);
  assert.equal(select([from1601], { ttr: 1600 }).length, 0);
});

test('ohne TTR erscheinen alle fünf Klassen', () => {
  assert.equal(select([open])[0].classes!.length, 5);
});

test('offenes Turnier ohne passende Klasse verschwindet', () => {
  assert.deepEqual(select([open], { ttr: 1900 }), []);
});

test('unlesbare Grenze passt immer', () => {
  const odd = { ...open, classes: [{ ...open.classes![0], ttrMin: null, ttrMax: null, ttrText: '1. BK' }] };
  assert.equal(select([odd], { ttr: 1900 }).length, 1);
});

test('Grenzen von Mannschaft, Doppel und Mixed filtern nicht: oft ist es die Summe', () => {
  for (const name of ['Erwachsene Mannschaft', 'Erwachsene Doppel', 'Erwachsene Mixed']) {
    const team = { ...open, classes: [{ ...open.classes![0], name, ttrMin: 2700, ttrMax: 3200 }] };
    assert.equal(select([team], { ttr: 1580 }).length, 1, name);
  }
});

test('unbekannte Klassen bleiben bei jedem TTR sichtbar', () => {
  const [card] = select([{ ...open, classes: null }], { ttr: 1900 });
  assert.equal(card.classes, null);
  assert.equal(card.day, '2027-01-01');
  assert.equal(card.time, null);
});

test('nur Samstag: Karte steht am Samstag und zeigt nur Samstagsklassen', () => {
  const [card] = select([open], { weekdays: [6] });
  assert.equal(card.day, '2027-01-02');
  assert.deepEqual(limits(card.classes), [1450, 1700]);
});

test('vergangene Klassen entfallen, Karte rückt auf den nächsten Tag', () => {
  const [card] = select([open], {}, '2027-01-02T00:00');
  assert.equal(card.day, '2027-01-02');
  assert.equal(card.classes!.length, 4);
});

test('unbekannte Klassen zählen für alle verbleibenden Turniertage', () => {
  const unclear = { ...open, classes: null };
  assert.equal(select([unclear], { weekdays: [7] })[0].day, '2027-01-03');
  assert.equal(select([unclear], {}, '2027-01-02T15:00')[0].day, '2027-01-02');
  assert.deepEqual(select([unclear], { weekdays: [1] }), []);
  assert.deepEqual(select([unclear], { weekdays: [5] }, '2027-01-02T15:00'), []);
});

test('Tage laufen über Monats- und Jahresgrenzen', () => {
  const newYear = { ...open, classes: null, startDate: '2026-12-30', endDate: '2027-01-02' };
  assert.equal(select([newYear], { weekdays: [6] })[0].day, '2027-01-02');
});

test('Serientermin verschwindet nach seiner Startzeit', () => {
  assert.equal(select([series], {}, '2027-01-01T20:00').length, 1);
  assert.equal(select([series], {}, '2027-01-01T20:01').length, 0);
});

test('Wochentag und Art gelten auch für Serien', () => {
  assert.equal(select([series], { weekdays: [5] }).length, 1);
  assert.equal(select([series], { weekdays: [6] }).length, 0);
  assert.equal(select([series], { kinds: ['ttvn-race', 'open'] }).length, 0);
});

test('nur gewählte Regionen', () => {
  assert.deepEqual(select([open, series], { regions: ['Münsterland'] }).map(c => c.tournament.id), ['1']);
});

test('volle ausblenden', () => {
  const fullSeries = { ...series, freeSpots: 0 };
  const allFull = { ...open, classes: open.classes!.map(c => ({ ...c, full: true })) };
  const partlyFull = { ...open, classes: open.classes!.map((c, i) => ({ ...c, full: i > 0 })) };
  assert.equal(select([fullSeries, allFull]).length, 2);
  assert.deepEqual(select([fullSeries, allFull], { hideFull: true }), []);
  assert.deepEqual(limits(select([partlyFull], { hideFull: true })[0].classes), [1300]);
});

test('unbekannte Platzzahl gilt nicht als voll', () => {
  assert.equal(select([{ ...series, freeSpots: null }], { hideFull: true }).length, 1);
});

test('TTR beeinflusst Serientermine nicht', () => {
  assert.equal(select([series], { ttr: 2500 }).length, 1);
});

test('sortiert nach Tag, dann Uhrzeit, Karten ohne Uhrzeit zuerst', () => {
  const unclear = { ...open, id: '2', classes: null };
  const earlier = { ...series, id: '3', startTime: '10:00' };
  const later = { ...series, id: '4', startDate: '2027-01-02', endDate: '2027-01-02', startTime: '09:00' };
  assert.deepEqual(select([later, series, earlier, unclear]).map(c => c.tournament.id), ['2', '3', '1', '4']);
});

test('regionOptions: alphabetisch, ohne Dubletten, gewählte Region bleibt', () => {
  assert.deepEqual(regionOptions([series, open, series], ['Aachen/Euregio', 'Zeven']), [
    'Aachen/Euregio', 'Münsterland', 'Osnabrück-Land', 'Zeven',
  ]);
});

test('restriction nennt nur echte Einschränkungen', () => {
  for (const wide of ['Deutschland', 'ITTF', 'ETTU']) assert.equal(restriction([wide, 'eingeladene Spieler']), null);
  assert.equal(restriction([]), null);
  assert.equal(restriction(['Niedersachsen', 'eingeladene Spieler']), 'Niedersachsen, eingeladene Spieler');
});
