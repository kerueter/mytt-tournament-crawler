import { setTimeout as sleep } from 'node:timers/promises';

export class NotFoundError extends Error {
  constructor(url: string) {
    super(`Status 404: ${url}`);
    this.name = 'NotFoundError';
  }
}

export type GetPage = (url: string) => Promise<string>;

const ATTEMPTS = 3;
const TIMEOUT_MS = 20_000;

/** Ruft Seiten mit Pause vor jeder Anfrage ab, um click-TT zu schonen. */
export function createGetPage({ fetch = globalThis.fetch, pauseMs = 400 }: { fetch?: typeof globalThis.fetch; pauseMs?: number } = {}): GetPage {
  return async url => {
    let lastError: unknown;
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      await sleep(pauseMs * attempt);
      try {
        const response = await fetch(url, {
          headers: { 'user-agent': 'turnierfinder/1.0' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (response.status === 404) throw new NotFoundError(url);
        if (!response.ok) throw new Error(`Status ${response.status}`);
        return await response.text();
      } catch (error) {
        if (error instanceof NotFoundError) throw error;
        lastError = error;
      }
    }
    const reason = lastError instanceof Error ? lastError.message : String(lastError);
    throw new Error(`Abruf fehlgeschlagen (${reason}): ${url}`, { cause: lastError });
  };
}
