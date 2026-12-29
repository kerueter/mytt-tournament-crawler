import { readFileSync } from 'node:fs';

/** Reads a trimmed real click-TT page from test/fixtures. */
export function fixture(name: string): string {
  return readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), 'utf8');
}
