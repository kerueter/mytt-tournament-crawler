import { readFileSync } from 'node:fs';

/** Liest eine gekürzte echte click-TT-Seite aus test/fixtures. */
export function fixture(name: string): string {
  return readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), 'utf8');
}
