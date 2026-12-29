import type { HTMLElement } from 'node-html-parser';

/** Visible text with single spaces. */
export function text(element: HTMLElement): string {
  return element.text.replace(/\s+/g, ' ').trim();
}

/** Text lines of a cell, split at <br>. */
export function lines(element: HTMLElement): string[] {
  const copy = element.clone() as HTMLElement;
  for (const br of copy.querySelectorAll('br')) br.replaceWith('\u0000');
  return copy.text
    .split('\u0000')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(line => line !== '');
}

/** Maps column header → position. */
export function columns(headerRow: HTMLElement): Map<string, number> {
  return new Map(headerRow.querySelectorAll('th').map((cell, index) => [text(cell), index]));
}
