import { berlinNow } from '../shared/time.ts';
import type { Tournament, TournamentData } from '../shared/types.ts';
import { parseCalendar, type CalendarEntry } from './calendar.ts';
import { parseDetail } from './detail.ts';
import { NotFoundError, type GetPage } from './http.ts';
import { calendarSources, type Source } from './sources.ts';

/** Collects all upcoming tournaments. Fails rather than returning incomplete calendars. */
export async function crawl(getPage: GetPage, now: Date): Promise<TournamentData> {
  const today = berlinNow(now).slice(0, 10);

  const entries = new Map<string, CalendarEntry>();
  for (const source of calendarSources(today)) {
    for (const entry of await readCalendar(getPage, source)) {
      if (isForAdults(entry)) entries.set(`${entry.federation} ${entry.id}`, entry);
    }
  }
  if (entries.size === 0) throw new Error('No tournaments for Damen/Herren found, click-TT has probably changed');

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

/** An empty value is kept, so that nothing disappears silently. */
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

/** Adds classes and deadline; null if the tournament does not belong on the page. */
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
