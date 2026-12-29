import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crawl } from '../src/crawl/crawl.ts';
import { NotFoundError } from '../src/crawl/http.ts';
import { fixture } from './helpers.ts';

const NOW = new Date('2026-12-28T12:00:00Z');
const isDetail = (url: string) => url.includes('tournamentCalendarDetail');
const isWttvOpen = (url: string) => url.includes('federation=WTTV') && !url.includes('circuit=');

/** A miniature click-TT: empty calendars, open WTTV tournaments in January, one detail page. */
function site(overrides: (url: string) => string | undefined = () => undefined) {
  const requests: string[] = [];
  const getPage = async (url: string) => {
    requests.push(url);
    const override = overrides(url);
    if (override !== undefined) return override;
    if (isDetail(url)) return fixture('detail-schlich');
    if (isWttvOpen(url) && url.includes('date=2027-01-01')) return fixture('calendar-wttv-open');
    return fixture('calendar-empty');
  };
  return { requests, getPage };
}

test('combines calendar and detail page', async () => {
  const data = await crawl(site().getPage, NOW);
  assert.equal(data.generatedAt, '2026-12-28T12:00:00.000Z');
  assert.equal(data.tournaments.length, 3);
  const [first] = data.tournaments;
  assert.equal(first.id, '831181');
  assert.equal(first.deadline, '2026-12-31T22:00');
  assert.equal(first.classes![0].ttrMin, 1601);
});

test("allows a 404 for next year's series", async () => {
  const { getPage } = site(url => {
    if (url.includes('circuit=2027_')) throw new NotFoundError(url);
    return undefined;
  });
  assert.equal((await crawl(getPage, NOW)).tournaments.length, 3);
});

test("fails on a 404 for this year's series", async () => {
  const { getPage } = site(url => {
    if (url.includes('circuit=2026_')) throw new NotFoundError(url);
    return undefined;
  });
  await assert.rejects(crawl(getPage, NOW), NotFoundError);
});

test("fails on any other error for next year's series", async () => {
  const { getPage } = site(url => {
    if (url.includes('circuit=2027_')) throw new Error('Status 500');
    return undefined;
  });
  await assert.rejects(crawl(getPage, NOW), /500/);
});

test('lists a tournament found in two months once', async () => {
  const { getPage, requests } = site(url =>
    isWttvOpen(url) && url.includes('date=2027-02-01') && !isDetail(url) ? fixture('calendar-wttv-open') : undefined,
  );
  assert.equal((await crawl(getPage, NOW)).tournaments.length, 3);
  assert.equal(requests.filter(isDetail).length, 3);
});

test('the same id in both federations means two tournaments', async () => {
  const { getPage } = site(url =>
    url.includes('federation=TTVN') && !url.includes('circuit=') && url.includes('date=2027-01-01') && !isDetail(url)
      ? fixture('calendar-wttv-open')
      : undefined,
  );
  assert.equal((await crawl(getPage, NOW)).tournaments.length, 6);
});

test('fetches details only for open tournaments with Damen/Herren', async () => {
  const { getPage, requests } = site(url => {
    if (url.includes('circuit=2027_') && url.includes('date=2027-01-01')) return fixture('calendar-wttv-series');
    if (isWttvOpen(url) && url.includes('date=2027-01-01') && !isDetail(url)) {
      return fixture('calendar-wttv-open').replace('Damen/Herren', 'Nachwuchs');
    }
    return undefined;
  });
  const data = await crawl(getPage, NOW);
  assert.equal(requests.filter(isDetail).length, 2);
  assert.ok(!data.tournaments.some(t => t.id === '831181'));
  assert.equal(data.tournaments.filter(t => t.kind === 'wttv-cup').length, 3);
});

test('drops qualifying tournaments, keeps unknown types', async () => {
  const type = (name: string) =>
    site(url => (isDetail(url) ? fixture('detail-schlich').replace('offenes Turnier', name) : undefined));
  const known = type('weiterführendes Turnier');
  // Everything filtered out, but the calendar was readable: not an error.
  assert.equal((await crawl(known.getPage, NOW)).tournaments.length, 0);
  assert.equal((await crawl(type('something new').getPage, NOW)).tournaments.length, 3);
});

test('drops open tournaments without an adult class', async () => {
  const { getPage } = site(url => (isDetail(url) ? fixture('detail-schlich').replaceAll('<b>Erwachsene', '<b>Jugend 19') : undefined));
  assert.equal((await crawl(getPage, NOW)).tournaments.length, 0);
});

test('missing detail page: keeps the tournament, classes unknown', async () => {
  const { getPage } = site(url => {
    if (isDetail(url)) throw new Error('Status 500');
    return undefined;
  });
  const data = await crawl(getPage, NOW);
  assert.equal(data.tournaments.length, 3);
  assert.ok(data.tournaments.every(t => t.classes === null && t.deadline === null));
});

test('fails if no calendar has a single row', async () => {
  await assert.rejects(crawl(async () => fixture('calendar-empty'), NOW), /No tournaments for/);
});

test('fails if there is no tournament for Damen/Herren at all', async () => {
  const { getPage } = site(url =>
    isWttvOpen(url) && !isDetail(url) ? fixture('calendar-wttv-open').replaceAll('Damen/Herren', 'Erwachsene') : undefined,
  );
  await assert.rejects(crawl(getPage, NOW), /Damen\/Herren/);
});

test('empty age group: keeps the tournament', async () => {
  const { getPage } = site(url =>
    isWttvOpen(url) && url.includes('date=2027-01-01') && !isDetail(url)
      ? fixture('calendar-wttv-open').replace('Damen/Herren', '')
      : undefined,
  );
  assert.equal((await crawl(getPage, NOW)).tournaments.length, 3);
});

test('output contains no internal fields', async () => {
  const data = await crawl(site().getPage, NOW);
  assert.ok(data.tournaments.every(t => !('ageGroups' in t)));
});

test('sorts by date and time', async () => {
  const { getPage } = site(url =>
    url.includes('circuit=2027_') && url.includes('date=2027-01-01') ? fixture('calendar-wttv-series') : undefined,
  );
  const keys = (await crawl(getPage, NOW)).tournaments.map(t => `${t.startDate} ${t.startTime ?? ''}`);
  assert.deepEqual(keys, [...keys].sort());
});

test('“today” follows German time', async () => {
  const { getPage, requests } = site();
  await crawl(getPage, new Date('2026-12-31T23:30:00Z'));
  assert.ok(requests.every(url => !url.includes('date=2026-11-01')));
  assert.ok(requests.some(url => url.includes('date=2027-06-01')));
});

test('keeps a tournament that started last month until its last day', async () => {
  // click-TT lists a tournament only in the month it starts in.
  const { getPage } = site(url => {
    if (isDetail(url)) return undefined;
    if (isWttvOpen(url) && url.includes('date=2026-12-01')) {
      return fixture('calendar-wttv-open').replace('01.01.2027 - 03.01.2027', '30.12.2026 - 03.01.2027');
    }
    return fixture('calendar-empty');
  });
  const data = await crawl(getPage, new Date('2027-01-01T05:17:00Z'));
  assert.ok(data.tournaments.some(t => t.id === '831181' && t.startDate === '2026-12-30'));
});

test('drops finished tournaments, keeps running ones', async () => {
  const { getPage, requests } = site();
  const data = await crawl(getPage, new Date('2027-01-03T12:00:00Z'));
  assert.ok(data.tournaments.some(t => t.id === '831181'));
  const later = await crawl(getPage, new Date('2027-01-04T12:00:00Z'));
  assert.equal(later.tournaments.length, 0);
  assert.equal(requests.filter(isDetail).length, data.tournaments.length);
});
