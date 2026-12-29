import type { Kind } from './types.ts';

export interface Filters {
  regions: string[];
  /** 1 = Monday … 7 = Sunday */
  weekdays: number[];
  kinds: Kind[];
  hideFull: boolean;
  /** The user's own Q-TTR, null = not given */
  ttr: number | null;
}

export const DEFAULT_FILTERS: Filters = {
  regions: ['Münsterland', 'Ostwestfalen-Nord', 'Osnabrück-Stadt', 'Osnabrück-Land'],
  weekdays: [1, 2, 3, 4, 5, 6, 7],
  kinds: ['wttv-cup', 'ttvn-race', 'open'],
  hideFull: false,
  ttr: null,
};

const MAX_TTR = 3000;

export function parseTtr(input: string): number | null {
  const value = input.trim();
  return /^\d+$/.test(value) && isTtr(Number(value)) ? Number(value) : null;
}

/** Reads saved filters. Unusable fields fall back to their default. */
export function loadFilters(raw: string | null): Filters {
  const defaults = structuredClone(DEFAULT_FILTERS);
  let saved: Record<string, unknown>;
  try {
    saved = Object(JSON.parse(raw ?? ''));
  } catch {
    return defaults;
  }
  return {
    regions: isListOf(saved.regions, isString) ? saved.regions : defaults.regions,
    weekdays: isListOf(saved.weekdays, isWeekday) ? saved.weekdays : defaults.weekdays,
    kinds: isListOf(saved.kinds, isKind) ? saved.kinds : defaults.kinds,
    hideFull: typeof saved.hideFull === 'boolean' ? saved.hideFull : defaults.hideFull,
    ttr: isTtr(saved.ttr) ? saved.ttr : defaults.ttr,
  };
}

const isString = (value: unknown): value is string => typeof value === 'string';
const isWeekday = (value: unknown): value is number => DEFAULT_FILTERS.weekdays.includes(value as number);
const isKind = (value: unknown): value is Kind => DEFAULT_FILTERS.kinds.includes(value as Kind);
const isTtr = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_TTR;

function isListOf<T>(value: unknown, check: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.every(check);
}
