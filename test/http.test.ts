import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGetPage, NotFoundError } from '../src/crawl/http.ts';

/** Antwortet der Reihe nach mit den angegebenen Statuscodes. */
function server(...statuses: number[]) {
  const calls: { url: string; userAgent: string | null }[] = [];
  const fetch = async (url: unknown, init?: RequestInit) => {
    calls.push({ url: String(url), userAgent: new Headers(init?.headers).get('user-agent') });
    return new Response('Seite', { status: statuses[calls.length - 1] });
  };
  return { calls, getPage: createGetPage({ fetch: fetch as typeof globalThis.fetch, pauseMs: 0 }) };
}

test('versucht es bei Serverfehlern erneut', async () => {
  const { calls, getPage } = server(500, 500, 200);
  assert.equal(await getPage('https://example.org/'), 'Seite');
  assert.equal(calls.length, 3);
  assert.equal(calls[0].userAgent, 'turnierfinder/1.0');
});

test('gibt nach drei Versuchen auf und nennt Adresse und Status', async () => {
  const { calls, getPage } = server(500, 500, 500, 200);
  await assert.rejects(getPage('https://example.org/x'), /500.*https:\/\/example\.org\/x/);
  assert.equal(calls.length, 3);
});

test('wiederholt nach einem Verbindungsfehler', async () => {
  let calls = 0;
  const fetch = async () => {
    if (++calls === 1) throw new TypeError('fetch failed');
    return new Response('Seite');
  };
  assert.equal(await createGetPage({ fetch, pauseMs: 0 })('https://example.org/'), 'Seite');
});

test('404 wird sofort gemeldet', async () => {
  const { calls, getPage } = server(404, 200);
  await assert.rejects(getPage('https://example.org/'), NotFoundError);
  assert.equal(calls.length, 1);
});
