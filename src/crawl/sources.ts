import type { Federation, Kind } from '../shared/types.ts';
import { HOSTS } from './hosts.ts';

export interface Source {
  federation: Federation;
  kind: Kind;
  url: string;
  /** May be missing, e.g. next year's series before it has been created */
  optional: boolean;
}

const MONTHS = 6;
const PATH = '/cgi-bin/WebObjects/nuLigaTTDE.woa/wa/tournamentCalendar';

const CALENDARS: { federation: Federation; kind: Kind; circuit?: (year: number) => string }[] = [
  { federation: 'WTTV', kind: 'open' },
  { federation: 'WTTV', kind: 'wttv-cup', circuit: year => `${year}_Turnierserie` },
  { federation: 'TTVN', kind: 'open' },
  { federation: 'TTVN', kind: 'ttvn-race', circuit: year => `TTVN-Race ${year % 100}` },
];

/**
 * All calendar pages from the current month on. For open tournaments also the previous month:
 * click-TT lists a tournament only in the month it starts in. today = YYYY-MM-DD
 */
export function calendarSources(today: string): Source[] {
  const [currentYear, currentMonth] = today.split('-').map(Number);
  const sources: Source[] = [];

  for (let offset = -1; offset < MONTHS; offset++) {
    const month = currentMonth - 1 + offset;
    const year = currentYear + Math.floor(month / 12);
    const date = `${year}-${String(((month + 12) % 12) + 1).padStart(2, '0')}-01`;

    for (const { federation, kind, circuit } of CALENDARS) {
      if (offset < 0 && circuit) continue;
      const url = new URL(PATH, HOSTS[federation]);
      url.searchParams.set('federation', federation);
      url.searchParams.set('date', date);
      if (circuit) url.searchParams.set('circuit', circuit(year));
      sources.push({ federation, kind, url: url.href, optional: circuit !== undefined && year > currentYear });
    }
  }
  return sources;
}
