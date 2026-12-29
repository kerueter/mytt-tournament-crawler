import { parse, type HTMLElement } from 'node-html-parser';
import type { PlayClass } from '../shared/types.ts';
import { columns, text } from './html.ts';

export interface Detail {
  /** offenes Turnier, weiterführendes Turnier oder nicht lesbar */
  type: 'open' | 'qualifying' | 'unknown';
  /** null = nicht lesbar, leer = lesbar, aber keine Klasse für Erwachsene */
  classes: PlayClass[] | null;
  deadline: string | null;
}

const OTHER_AGE_GROUPS = /^(Jugend|Jungen|Mädchen|Junior|Senior)/;
const NOT_SINGLES = /Doppel|Mixed|Mannschaft/;

/** Liest die Detailseite eines offenen Turniers. Unlesbares wird zu null, nie zum Fehler. */
export function parseDetail(html: string, startDate: string, endDate: string): Detail {
  const root = parse(html);
  return {
    type: parseType(root),
    classes: parseClasses(root, startDate, endDate),
    deadline: parseDeadline(root),
  };
}

function parseType(root: HTMLElement): Detail['type'] {
  const line = root.querySelectorAll('p').map(text).find(value => value.startsWith('Turnierart:')) ?? '';
  if (line.includes('offenes Turnier')) return 'open';
  if (line.includes('weiterführendes Turnier')) return 'qualifying';
  return 'unknown';
}

function parseClasses(root: HTMLElement, startDate: string, endDate: string): PlayClass[] | null {
  for (const table of root.querySelectorAll('table')) {
    const [header, ...rows] = table.querySelectorAll('tr');
    const position = header ? columns(header) : new Map<string, number>();
    if (!position.has('Konkurrenzen') || !position.has('Termin')) continue;

    const classes: PlayClass[] = [];
    let readable = false;
    for (const row of rows) {
      const cells = row.querySelectorAll('td');
      const cell = (name: string) => {
        const element = cells[position.get(name) ?? -1];
        return element ? text(element) : '';
      };
      const name = cell('Konkurrenzen');
      if (name === '') continue;
      readable = true;
      if (OTHER_AGE_GROUPS.test(name)) continue;

      const start = parseStart(cell('Termin'), startDate, endDate);
      if (!start) return null;
      classes.push({ name, ...parseLimit(cell('Q-TTR')), start, full: /^0 freie/.test(cell('Teilnehmer')) });
    }

    const singles = classes.filter(entry => !NOT_SINGLES.test(entry.name));
    if (!readable) return null;
    return singles.length > 0 ? singles : classes;
  }
  return null;
}

/** „Fr. 01.01. 17:00 Uhr“; das Jahr ergibt sich aus dem Zeitraum des Turniers. */
function parseStart(when: string, startDate: string, endDate: string): string | null {
  const match = /(\d\d)\.(\d\d)\.\s+(\d\d:\d\d)/.exec(when);
  if (!match) return null;
  const [, day, month, time] = match;
  const years = [startDate.slice(0, 4), endDate.slice(0, 4)];
  const date = years.map(year => `${year}-${month}-${day}`).find(value => value >= startDate && value <= endDate);
  return date ? `${date}T${time}` : null;
}

/** „0 bis 1700, Erwachsene C“ oder „bis 2000“ */
function parseLimit(limit: string): Pick<PlayClass, 'ttrMin' | 'ttrMax' | 'ttrText'> {
  const match = /^(?:(\d+) )?bis (\d+)(?=,|$)/.exec(limit);
  if (match) return { ttrMin: Number(match[1] ?? 0), ttrMax: Number(match[2]), ttrText: null };
  return { ttrMin: null, ttrMax: null, ttrText: limit || null };
}

/** Nur Datum und Uhrzeit: Dahinter steht oft Freitext mit privaten Kontaktdaten. */
function parseDeadline(root: HTMLElement): string | null {
  const line = root.querySelectorAll('li').map(text).find(value => value.startsWith('Meldeschluss:')) ?? '';
  const match = /^Meldeschluss: (?:Meldeschluss war am )?(\d\d)\.(\d\d)\.(\d{4})(?: (\d\d:\d\d))?/.exec(line);
  if (!match) return null;
  const [, day, month, year, time = '23:59'] = match;
  return `${year}-${month}-${day}T${time}`;
}
