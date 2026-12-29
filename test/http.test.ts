import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGetPage, NotFoundError } from '../src/crawl/http.ts';

/** Answers with the given status codes, one after another. */
function server(...statuses: number[]) {
  const calls: { url: string; userAgent: string | null }[] = [];
  const fetch = async (url: unknown, init?: RequestInit) => {
    calls.push({ url: String(url), userAgent: new Headers(init?.headers).get('user-agent') });
    return new Response('page', { status: statuses[calls.length - 1] });
  };
  return { calls, getPage: createGetPage({ fetch: fetch as typeof globalThis.fetch, pauseMs: 0 }) };
}

test('retries on server errors', async () => {
  const { calls, getPage } = server(500, 500, 200);
  assert.equal(await getPage('https://example.org/'), 'page');
  assert.equal(calls.length, 3);
  assert.equal(calls[0].userAgent, 'turnierfinder/1.0');
});

test('gives up after three attempts and names URL and status', async () => {
  const { calls, getPage } = server(500, 500, 500, 200);
  await assert.rejects(getPage('https://example.org/x'), /500.*https:\/\/example\.org\/x/);
  assert.equal(calls.length, 3);
});

test('retries after a connection error', async () => {
  let calls = 0;
  const fetch = async () => {
    if (++calls === 1) throw new TypeError('fetch failed');
    return new Response('page');
  };
  assert.equal(await createGetPage({ fetch, pauseMs: 0 })('https://example.org/'), 'page');
});

test('reports a 404 immediately', async () => {
  const { calls, getPage } = server(404, 200);
  await assert.rejects(getPage('https://example.org/'), NotFoundError);
  assert.equal(calls.length, 1);
});
