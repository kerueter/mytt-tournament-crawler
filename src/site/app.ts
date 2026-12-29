import { regionOptions, selectCards } from '../shared/filter.ts';
import { DEFAULT_FILTERS, loadFilters, parseTtr, type Filters } from '../shared/settings.ts';
import { berlinNow } from '../shared/time.ts';
import type { Kind, TournamentData } from '../shared/types.ts';
import { byId, el } from './dom.ts';
import { ageLabel } from './labels.ts';
import { renderCards } from './render.ts';

const STORAGE_KEY = 'turnierfinder.filters';
const WEEKDAYS: [number, string, string][] = [
  [1, 'Mo', 'Montag'], [2, 'Di', 'Dienstag'], [3, 'Mi', 'Mittwoch'], [4, 'Do', 'Donnerstag'],
  [5, 'Fr', 'Freitag'], [6, 'Sa', 'Samstag'], [7, 'So', 'Sonntag'],
];
const KINDS: [Kind, string][] = [['wttv-cup', 'WTTV-Cup'], ['ttvn-race', 'TTVN-Race'], ['open', 'Offene']];

const ui = {
  age: byId('age'),
  regions: byId('regions'),
  addRegion: byId<HTMLSelectElement>('add-region'),
  weekdays: byId('weekdays'),
  kinds: byId('kinds'),
  ttr: byId<HTMLInputElement>('ttr'),
  hideFull: byId<HTMLInputElement>('hide-full'),
  stale: byId('stale'),
  count: byId('count'),
  reset: byId<HTMLButtonElement>('reset'),
  cards: byId('cards'),
};

let filters = loadFilters(readStorage());
let data: TournamentData | null = null;

/** Der Browserspeicher kann gesperrt sein, z. B. im privaten Modus. */
function readStorage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function change(update: Partial<Filters>): void {
  filters = { ...filters, ...update };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));
  } catch {
    // Dann gelten die Filter nur bis zum Schließen der Seite.
  }
  renderFilters();
  renderResults();
}

function toggled<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter(value => value !== item) : [...list, item];
}

function setUpFilters(): void {
  for (const [day, short, long] of WEEKDAYS) {
    const button = el('button', { type: 'button', textContent: short, ariaLabel: long });
    button.addEventListener('click', () => change({ weekdays: toggled(filters.weekdays, day) }));
    ui.weekdays.append(button);
  }
  for (const [kind, label] of KINDS) {
    const button = el('button', { type: 'button', textContent: label });
    button.addEventListener('click', () => change({ kinds: toggled(filters.kinds, kind) }));
    ui.kinds.append(button);
  }
  ui.addRegion.addEventListener('change', () => change({ regions: [...filters.regions, ui.addRegion.value] }));
  ui.hideFull.addEventListener('change', () => change({ hideFull: ui.hideFull.checked }));
  ui.ttr.value = filters.ttr?.toString() ?? '';
  ui.ttr.addEventListener('input', () => {
    const ttr = parseTtr(ui.ttr.value);
    ui.ttr.ariaInvalid = String(ttr === null && ui.ttr.value.trim() !== '');
    change({ ttr });
  });
  ui.reset.addEventListener('click', () => change({ ...structuredClone(DEFAULT_FILTERS), ttr: filters.ttr }));
  byId('filters').addEventListener('submit', event => event.preventDefault());
}

function renderFilters(): void {
  WEEKDAYS.forEach(([day], index) => {
    (ui.weekdays.children[index] as HTMLElement).ariaPressed = String(filters.weekdays.includes(day));
  });
  KINDS.forEach(([kind], index) => {
    (ui.kinds.children[index] as HTMLElement).ariaPressed = String(filters.kinds.includes(kind));
  });
  ui.hideFull.checked = filters.hideFull;

  ui.regions.replaceChildren(
    ...filters.regions.map(region => {
      const button = el('button', { type: 'button', ariaLabel: `${region} entfernen` },
        region, el('span', { className: 'remove', textContent: '×', ariaHidden: 'true' }));
      button.addEventListener('click', () => {
        change({ regions: filters.regions.filter(value => value !== region) });
        ui.addRegion.focus();
      });
      return button;
    }),
  );
  const available = regionOptions(data?.tournaments ?? [], DEFAULT_FILTERS.regions).filter(region => !filters.regions.includes(region));
  ui.addRegion.replaceChildren(
    el('option', { value: '', textContent: '+ Region', disabled: true, selected: true }),
    ...available.map(region => el('option', { value: region, textContent: region })),
  );
}

function renderResults(): void {
  if (!data) return;
  const now = new Date();
  const localNow = berlinNow(now);
  const age = ageLabel(data.generatedAt, now);
  const cards = selectCards(data.tournaments, filters, localNow);

  ui.age.textContent = age.text;
  ui.stale.hidden = !age.stale;
  ui.count.textContent =
    cards.length === 0 ? 'Mit diesen Filtern gibt es gerade keine Turniere.' : cards.length === 1 ? '1 Turnier' : `${cards.length} Turniere`;
  ui.reset.hidden = cards.length > 0;
  renderCards(ui.cards, cards, localNow);
}

async function load(): Promise<void> {
  try {
    const response = await fetch('./tournaments.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Status ${response.status}`);
    const loaded: TournamentData = await response.json();
    if (!Array.isArray(loaded.tournaments)) throw new Error('Unerwartete Daten');
    data = loaded;
  } catch (error) {
    console.error(error);
    if (!data) {
      ui.count.textContent = 'Die Turnierdaten konnten nicht geladen werden. Bitte später noch einmal versuchen.';
      return;
    }
  }
  renderFilters();
  renderResults();
}

setUpFilters();
renderFilters();
void load();
// Auf dem Handy bleiben Tabs oft tagelang offen.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void load();
});
