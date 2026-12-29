import type { HTMLElement } from 'node-html-parser';

/** Sichtbarer Text mit einfachen Leerzeichen. */
export function text(element: HTMLElement): string {
  return element.text.replace(/\s+/g, ' ').trim();
}

/** Textzeilen einer Zelle, getrennt an <br>. */
export function lines(element: HTMLElement): string[] {
  const copy = element.clone() as HTMLElement;
  for (const br of copy.querySelectorAll('br')) br.replaceWith('\u0000');
  return copy.text
    .split('\u0000')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(line => line !== '');
}

/** Zuordnung Spaltenkopf → Position. */
export function columns(headerRow: HTMLElement): Map<string, number> {
  return new Map(headerRow.querySelectorAll('th').map((cell, index) => [text(cell), index]));
}
