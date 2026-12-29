import { berlinNow } from '../shared/time.ts';
import type { Tournament, TournamentData } from '../shared/types.ts';
import { parseCalendar, type CalendarEntry } from './calendar.ts';
import { parseDetail } from './detail.ts';
import { NotFoundError, type GetPage } from './http.ts';
import { calendarSources, type Source } from './sources.ts';

/** Holt alle kommenden Turniere. Bricht ab, statt unvollständige Kalender zu liefern. */
export async function crawl(getPage: GetPage, now: Date): Promise<TournamentData> {
  const today = berlinNow(now).slice(0, 10);

  const entries = new Map<string, CalendarEntry>();
  for (const source of calendarSources(today)) {
    for (const entry of await readCalendar(getPage, source)) {
      if (isForAdults(entry)) entries.set(`${entry.federation} ${entry.id}`, entry);
    }
  }
  if (entries.size === 0) throw new Error('Keine Turniere für Damen/Herren gefunden, vermutlich hat sich click-TT geändert');

  const tournaments: Tournament[] = [];
  for (const { ageGroups: _, ...tournament } of entries.values()) {
    if (tournament.endDate < today) continue;
    const complete = tournament.kind === 'open' ? await addDetail(getPage, tournament) : tournament;
    if (complete) tournaments.push(complete);
  }

  const sortKey = (t: Tournament) => `${t.startDate} ${t.startTime ?? ''}`;
  tournaments.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  return { generatedAt: now.toISOString(), tournaments };
}

/** Eine leere Angabe bleibt drin, damit nichts still verschwindet. */
function isForAdults({ ageGroups }: CalendarEntry): boolean {
  return ageGroups === '' || ageGroups.includes('Damen/Herren');
}

async function readCalendar(getPage: GetPage, source: Source): Promise<CalendarEntry[]> {
  let html: string;
  try {
    html = await getPage(source.url);
  } catch (error) {
    if (source.optional && error instanceof NotFoundError) return [];
    throw error;
  }
  try {
    return parseCalendar(html, source.federation, source.kind);
  } catch (error) {
    throw new Error(`${(error as Error).message} (${source.url})`, { cause: error });
  }
}

/** Ergänzt Klassen und Meldeschluss; null, wenn das Turnier nicht auf die Seite gehört. */
async function addDetail(getPage: GetPage, tournament: Tournament): Promise<Tournament | null> {
  let html: string;
  try {
    html = await getPage(tournament.url);
  } catch {
    return tournament;
  }
  const { type, classes, deadline } = parseDetail(html, tournament.startDate, tournament.endDate);
  if (type === 'qualifying' || classes?.length === 0) return null;
  return { ...tournament, classes, deadline };
}
