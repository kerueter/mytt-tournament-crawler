import { isTeamClass } from '../shared/classes.ts';
import { berlinNow } from '../shared/time.ts';
import type { PlayClass, Tournament } from '../shared/types.ts';

const DAY_HEADING = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const WEEKDAY = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' });
const STANDARD_SINGLES = ['Erwachsene Einzel', 'Damen/Herren Einzel'];
const TOP_TTR = 3000;
const STALE_MS = 24 * 60 * 60 * 1000;

const utc = (date: string) => new Date(`${date}T00:00Z`);

export function dayHeading(day: string): string {
  return DAY_HEADING.format(utc(day));
}

/** “Sa 17:00” */
export function shortStart(start: string): string {
  const [date, time] = start.split('T');
  return `${WEEKDAY.format(utc(date))} ${time}`;
}

/** “1.–3.1.” or “30.12.–2.1.” */
export function dateRange(startDate: string, endDate: string): string {
  const [start, end] = [startDate, endDate].map(date => {
    const [, month, day] = date.split('-').map(Number);
    return { month, day };
  });
  const last = `${end.day}.${end.month}.`;
  if (startDate === endDate) return last;
  return start.month === end.month ? `${start.day}.–${last}` : `${start.day}.${start.month}.–${last}`;
}

export function classLabel({ name, ttrMin, ttrMax, ttrText }: PlayClass): string {
  const limit = ttrText ?? limitLabel(ttrMin ?? 0, ttrMax ?? Infinity, isTeamClass(name) ? Infinity : TOP_TTR);
  return STANDARD_SINGLES.includes(name) ? limit : `${name}, ${limit}`;
}

/** From top upwards the upper limit counts as open-ended. */
function limitLabel(min: number, max: number, top: number): string {
  if (min > 0) return max < top ? `${min} bis ${max}` : `ab ${min}`;
  return max < top ? `bis ${max}` : 'ohne TTR-Grenze';
}

export function deadlineLabel(deadline: string, now: string): string {
  if (deadline < now) return 'Meldeschluss vorbei';
  const [date, time] = deadline.split('T');
  return `Meldeschluss ${dateRange(date, date)}, ${time}`;
}

export function spotsLabel({ freeSpots, totalSpots, waiting }: Tournament): string {
  if (freeSpots === null) return 'Plätze unbekannt';
  const spots = freeSpots === 0 ? 'voll' : `${freeSpots}/${totalSpots} frei`;
  return waiting ? `${spots} · ${waiting} auf der Warteliste` : spots;
}

export function ageLabel(generatedAt: string, now: Date): { text: string; stale: boolean } {
  const generated = new Date(generatedAt);
  if (Number.isNaN(generated.getTime())) return { text: 'Stand: unbekannt', stale: true };
  const [date, time] = berlinNow(generated).split('T');
  const day = date === berlinNow(now).slice(0, 10) ? 'heute' : dateRange(date, date);
  return { text: `Stand: ${day}, ${time} Uhr`, stale: now.getTime() - generated.getTime() > STALE_MS };
}
