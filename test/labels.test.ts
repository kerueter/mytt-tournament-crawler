import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PlayClass, Tournament } from '../src/shared/types.ts';
import { ageLabel, classLabel, dateRange, dayHeading, deadlineLabel, shortStart, spotsLabel } from '../src/site/labels.ts';

const cls = (values: Partial<PlayClass>): PlayClass => ({
  name: 'Erwachsene Einzel', ttrMin: 0, ttrMax: 3000, ttrText: null, start: '2027-01-02T17:00', full: false, ...values,
});

test('classLabel nennt die TTR-Grenze', () => {
  assert.equal(classLabel(cls({ ttrMax: 1700 })), 'bis 1700');
  assert.equal(classLabel(cls({ ttrMin: 1601 })), 'ab 1601');
  assert.equal(classLabel(cls({ ttrMin: 1601, ttrMax: 1800 })), '1601 bis 1800');
  assert.equal(classLabel(cls({})), 'ohne TTR-Grenze');
  assert.equal(classLabel(cls({ ttrMin: null, ttrMax: null })), 'ohne TTR-Grenze');
  assert.equal(classLabel(cls({ ttrMin: null, ttrMax: null, ttrText: '1. BK' })), '1. BK');
});

test('classLabel nennt den Namen, wenn es nicht das normale Einzel ist', () => {
  assert.equal(classLabel(cls({ name: 'Damen Einzel', ttrMax: 1500 })), 'Damen Einzel, bis 1500');
  assert.equal(classLabel(cls({ name: 'Damen/Herren Einzel', ttrMax: 1500 })), 'bis 1500');
});

test('classLabel zeigt Grenzen von Mannschaften wörtlich, auch über 3000', () => {
  const team = (ttrMin: number | null, ttrMax: number | null) => classLabel(cls({ name: 'Erwachsene Mannschaft', ttrMin, ttrMax }));
  assert.equal(team(2700, 3200), 'Erwachsene Mannschaft, 2700 bis 3200');
  assert.equal(team(0, 3500), 'Erwachsene Mannschaft, bis 3500');
  assert.equal(team(null, null), 'Erwachsene Mannschaft, ohne TTR-Grenze');
});

test('Tage und Zeiten', () => {
  assert.equal(dayHeading('2027-01-01'), 'Freitag, 1. Januar');
  assert.equal(shortStart('2027-01-02T17:00'), 'Sa 17:00');
  assert.equal(dateRange('2027-01-01', '2027-01-03'), '1.–3.1.');
  assert.equal(dateRange('2026-12-30', '2027-01-02'), '30.12.–2.1.');
  assert.equal(dateRange('2027-01-02', '2027-01-02'), '2.1.');
});

test('Meldeschluss', () => {
  assert.equal(deadlineLabel('2026-12-31T22:00', '2026-12-31T22:00'), 'Meldeschluss 31.12., 22:00');
  assert.equal(deadlineLabel('2026-12-31T22:00', '2026-12-31T22:01'), 'Meldeschluss vorbei');
});

test('freie Plätze und Warteliste', () => {
  const spots = (freeSpots: number | null, waiting: number) =>
    spotsLabel({ freeSpots, totalSpots: 16, waiting } as Tournament);
  assert.equal(spots(13, 0), '13/16 frei');
  assert.equal(spots(0, 3), 'voll · 3 auf der Warteliste');
  assert.equal(spots(0, 0), 'voll');
  assert.equal(spots(2, 1), '2/16 frei · 1 auf der Warteliste');
  assert.equal(spots(null, 0), 'Plätze unbekannt');
});

test('ageLabel nennt den Stand in deutscher Zeit', () => {
  const at = '2026-12-28T13:00:00Z';
  assert.deepEqual(ageLabel(at, new Date('2026-12-28T20:00:00Z')), { text: 'Stand: heute, 14:00 Uhr', stale: false });
  assert.equal(ageLabel(at, new Date('2026-12-29T07:00:00Z')).text, 'Stand: 28.12., 14:00 Uhr');
});

test('ageLabel warnt nach 24 Stunden', () => {
  const at = '2026-12-28T13:00:00Z';
  assert.equal(ageLabel(at, new Date('2026-12-29T12:59:00Z')).stale, false);
  assert.equal(ageLabel(at, new Date('2026-12-29T13:01:00Z')).stale, true);
  assert.equal(ageLabel('unlesbar', new Date()).stale, true);
});
