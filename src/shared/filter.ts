import { isTeamClass } from './classes.ts';
import type { Filters } from './settings.ts';
import type { PlayClass, Tournament } from './types.ts';

/** Ein Turnier, so wie es unter einem Tag erscheint. */
export interface Card {
  tournament: Tournament;
  /** YYYY-MM-DD */
  day: string;
  /** HH:MM */
  time: string | null;
  /** Passende Klassen nach Termin; null bei Serien und unlesbaren Klassen */
  classes: PlayClass[] | null;
}

/** Wendet alle Filter an. now = deutsche Ortszeit, YYYY-MM-DDTHH:MM */
export function selectCards(all: Tournament[], filters: Filters, now: string): Card[] {
  return all
    .filter(t => filters.regions.includes(t.region) && filters.kinds.includes(t.kind))
    .map(t => (t.kind === 'open' ? openCard(t, filters, now) : seriesCard(t, filters, now)))
    .filter(card => card !== null)
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
}

function seriesCard(tournament: Tournament, filters: Filters, now: string): Card | null {
  const { startDate, startTime, freeSpots } = tournament;
  if (`${startDate}T${startTime ?? '23:59'}` < now) return null;
  if (!filters.weekdays.includes(weekday(startDate))) return null;
  if (filters.hideFull && freeSpots === 0) return null;
  return { tournament, day: startDate, time: startTime, classes: null };
}

function openCard(tournament: Tournament, filters: Filters, now: string): Card | null {
  if (tournament.classes === null) {
    const day = days(tournament).find(date => date >= now.slice(0, 10) && filters.weekdays.includes(weekday(date)));
    return day ? { tournament, day, time: null, classes: null } : null;
  }

  const classes = tournament.classes
    .filter(c => c.start >= now && filters.weekdays.includes(weekday(c.start.slice(0, 10))))
    .filter(c => !(filters.hideFull && c.full) && fits(c, filters.ttr))
    .sort((a, b) => a.start.localeCompare(b.start));
  if (classes.length === 0) return null;
  const [day, time] = classes[0].start.split('T');
  return { tournament, day, time, classes };
}

/** Unlesbare Grenzen und Teamgrenzen passen immer, damit nichts still verschwindet. */
function fits({ name, ttrMin, ttrMax }: PlayClass, ttr: number | null): boolean {
  return ttr === null || isTeamClass(name) || ((ttrMin === null || ttr >= ttrMin) && (ttrMax === null || ttr <= ttrMax));
}

const sortKey = (card: Card) => `${card.day} ${card.time ?? ''}`;

/** 1 = Montag … 7 = Sonntag */
function weekday(date: string): number {
  return new Date(`${date}T00:00Z`).getUTCDay() || 7;
}

function days({ startDate, endDate }: Tournament): string[] {
  const result: string[] = [];
  for (const day = new Date(`${startDate}T00:00Z`); ; day.setUTCDate(day.getUTCDate() + 1)) {
    const date = day.toISOString().slice(0, 10);
    if (date > endDate) return result;
    result.push(date);
  }
}

/** Alle Regionen mit Terminen, dazu bereits gewählte ohne aktuelle Termine. */
export function regionOptions(all: Tournament[], selected: string[]): string[] {
  return [...new Set([...all.map(t => t.region), ...selected])].sort((a, b) => a.localeCompare(b, 'de'));
}

/** Für wen ein Turnier offen ist, wenn nicht für ganz Deutschland. */
export function restriction(openTo: string[]): string | null {
  const unrestricted = openTo.some(value => ['Deutschland', 'ITTF', 'ETTU'].includes(value));
  return unrestricted || openTo.length === 0 ? null : openTo.join(', ');
}
