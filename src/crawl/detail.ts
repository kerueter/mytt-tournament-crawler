import { parse, type HTMLElement } from 'node-html-parser';
import { isTeamClass } from '../shared/classes.ts';
import type { PlayClass } from '../shared/types.ts';
import { columns, text } from './html.ts';

export interface Detail {
  /** open tournament, qualifying tournament, or unreadable */
  type: 'open' | 'qualifying' | 'unknown';
  /** null = unreadable, empty = readable but without a class for adults */
  classes: PlayClass[] | null;
  deadline: string | null;
}

const OTHER_AGE_GROUPS = /^(Jugend|Jungen|Mädchen|Junior|Senior)/;

/** Parses the detail page of an open tournament. Unreadable parts become null, never an error. */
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

    const singles = classes.filter(entry => !isTeamClass(entry.name));
    if (!readable) return null;
    return singles.length > 0 ? singles : classes;
  }
  return null;
}

/** “Fr. 01.01. 17:00 Uhr”; the year follows from the tournament's date range. */
function parseStart(when: string, startDate: string, endDate: string): string | null {
  const match = /(\d\d)\.(\d\d)\.\s+(\d\d:\d\d)/.exec(when);
  if (!match) return null;
  const [, day, month, time] = match;
  const years = [startDate.slice(0, 4), endDate.slice(0, 4)];
  const date = years.map(year => `${year}-${month}-${day}`).find(value => value >= startDate && value <= endDate);
  return date ? `${date}T${time}` : null;
}

/** “0 bis 1700, Erwachsene C” or “bis 2000” */
function parseLimit(limit: string): Pick<PlayClass, 'ttrMin' | 'ttrMax' | 'ttrText'> {
  const match = /^(?:(\d+) )?bis (\d+)(?=,|$)/.exec(limit);
  if (match) return { ttrMin: Number(match[1] ?? 0), ttrMax: Number(match[2]), ttrText: null };
  return { ttrMin: null, ttrMax: null, ttrText: limit || null };
}

/** Date and time only: they are often followed by free text with private contact details. */
function parseDeadline(root: HTMLElement): string | null {
  const line = root.querySelectorAll('li').map(text).find(value => value.startsWith('Meldeschluss:')) ?? '';
  const match = /^Meldeschluss: (?:Meldeschluss war am )?(\d\d)\.(\d\d)\.(\d{4})(?: (\d\d:\d\d))?/.exec(line);
  if (!match) return null;
  const [, day, month, year, time = '23:59'] = match;
  return `${year}-${month}-${day}T${time}`;
}
