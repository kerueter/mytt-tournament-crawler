import { restriction, type Card } from '../shared/filter.ts';
import type { PlayClass, Tournament } from '../shared/types.ts';
import { el } from './dom.ts';
import { classLabel, dateRange, dayHeading, deadlineLabel, shortStart, spotsLabel } from './labels.ts';

/** Zeigt die Karten, nach Tagen gruppiert. Erwartet sie in der Reihenfolge von selectCards. */
export function renderCards(target: HTMLElement, cards: Card[], now: string): void {
  const sections = new Map<string, HTMLElement>();
  for (const card of cards) {
    let list = sections.get(card.day);
    if (!list) {
      list = el('ul', { className: 'cards' });
      sections.set(card.day, list);
    }
    list.append(renderCard(card, now));
  }
  target.replaceChildren(
    ...[...sections].map(([day, list]) => el('section', {}, el('h2', { textContent: dayHeading(day) }), list)),
  );
}

function renderCard({ tournament: t, time, classes }: Card, now: string): HTMLElement {
  const isOpen = t.kind === 'open';
  const when = isOpen && t.startDate !== t.endDate ? dateRange(t.startDate, t.endDate) : isOpen && time ? `ab ${time}` : time;
  const limitedTo = restriction(t.openTo);

  return el('li', { className: 'card' },
    el('h3', {}, when ? el('span', { className: 'when', textContent: when }) : null, ` ${t.title}`),
    el('p', { className: 'place', textContent: [t.organizer, t.region].filter(Boolean).join(' · ') }),
    limitedTo ? el('p', { textContent: `Offen für: ${limitedTo}` }) : null,
    classes ? el('ul', { className: 'classes' }, ...classes.map(renderClass)) : null,
    isOpen && !classes ? el('p', { textContent: 'Klassen bitte bei click-TT prüfen' }) : null,
    el('div', { className: 'bottom' }, isOpen ? renderDeadline(t, now) : renderSpots(t), renderLink(t)),
  );
}

function renderClass(entry: PlayClass): HTMLElement {
  return el('li', {},
    el('span', { textContent: classLabel(entry) }),
    el('span', { className: 'start', textContent: shortStart(entry.start) }),
    entry.full ? el('span', { className: 'full', textContent: 'voll' }) : null,
  );
}

function renderDeadline(t: Tournament, now: string): HTMLElement {
  return el('span', { textContent: t.deadline ? deadlineLabel(t.deadline, now) : '' });
}

function renderSpots(t: Tournament): HTMLElement {
  const level = t.freeSpots === null ? '' : t.freeSpots === 0 ? 'full' : t.freeSpots / (t.totalSpots ?? 1) < 0.25 ? 'few' : 'free';
  return el('span', { className: `spots ${level}`, textContent: spotsLabel(t) });
}

function renderLink(t: Tournament): HTMLElement {
  return el('a', {
    href: t.url,
    target: '_blank',
    rel: 'noopener',
    textContent: 'Anmelden',
    ariaLabel: `Anmelden: ${t.title}, ${t.organizer} (neuer Tab)`,
  });
}
