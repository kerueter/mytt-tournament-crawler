import { parse } from 'node-html-parser';
import type { Federation, Kind, Tournament } from '../shared/types.ts';
import { columns, lines, text } from './html.ts';
import { HOSTS } from './hosts.ts';

export interface CalendarEntry extends Tournament {
  ageGroups: string;
}

const REQUIRED = ['Termin', 'Turnier', 'Ort (Region)', 'offen für', 'Altersklasse'];
const REQUIRED_SERIES = ['frei', 'Warteliste'];

/** Liest eine Monatsseite des Turnierkalenders. */
export function parseCalendar(html: string, federation: Federation, kind: Kind): CalendarEntry[] {
  const table = parse(html).querySelector('table.result-set');
  if (!table) throw new Error('Tabelle mit Turnieren nicht gefunden');

  const [header, ...rows] = table.querySelectorAll('tr');
  const position = header ? columns(header) : new Map<string, number>();
  const required = kind === 'open' ? REQUIRED : [...REQUIRED, ...REQUIRED_SERIES];
  const missing = required.filter(name => !position.has(name));
  if (missing.length > 0) throw new Error(`Spalten fehlen: ${missing.join(', ')}`);

  const entries: CalendarEntry[] = [];
  for (const row of rows) {
    const cells = row.querySelectorAll('td');
    const cell = (name: string) => cells[position.get(name)!];
    const link = cells.length > 1 ? cell('Turnier')?.querySelector('a') : null;
    if (!link) continue;

    const url = new URL(link.getAttribute('href') ?? '', HOSTS[federation]);
    const id = url.searchParams.get('tournament');
    if (url.origin !== HOSTS[federation] || !id) throw new Error(`Unerwartete Adresse: ${url.href}`);

    const spots = kind === 'open' ? null : /^(\d+)\/(\d+)$/.exec(text(cell('frei')));
    entries.push({
      id,
      federation,
      kind,
      title: text(link),
      organizer: lines(cell('Turnier')).slice(1).join(' '),
      region: text(cell('Ort (Region)')),
      openTo: lines(cell('offen für')),
      ...parseWhen(text(cell('Termin'))),
      freeSpots: spots ? Number(spots[1]) : null,
      totalSpots: spots ? Number(spots[2]) : null,
      waiting: kind === 'open' ? null : Number(/^\d+$/.exec(text(cell('Warteliste')))?.[0] ?? 0),
      classes: null,
      deadline: null,
      url: url.href,
      ageGroups: text(cell('Altersklasse')),
    });
  }
  return entries;
}

/** „Fr. 01.01.2027 09:55 Uhr“, „02.01.2027“ oder „01.01.2027 - 03.01.2027“ */
function parseWhen(when: string): Pick<Tournament, 'startDate' | 'endDate' | 'startTime'> {
  const dates = [...when.matchAll(/(\d\d)\.(\d\d)\.(\d{4})/g)].map(([, day, month, year]) => `${year}-${month}-${day}`);
  if (dates.length === 0) throw new Error(`Termin nicht lesbar: ${when}`);
  return {
    startDate: dates[0],
    endDate: dates[1] ?? dates[0],
    startTime: /\b(\d\d:\d\d)\b/.exec(when)?.[1] ?? null,
  };
}
