import type { Federation, Kind } from '../shared/types.ts';
import { HOSTS } from './hosts.ts';

export interface Source {
  federation: Federation;
  kind: Kind;
  url: string;
  /** Darf fehlen, z. B. die noch nicht angelegte Serie des Folgejahres */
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
 * Alle Kalenderseiten vom laufenden Monat an. Bei offenen Turnieren auch der Vormonat:
 * click-TT führt ein Turnier nur in dem Monat, in dem es beginnt. today = YYYY-MM-DD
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
