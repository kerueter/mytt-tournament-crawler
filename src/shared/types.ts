export type Federation = 'WTTV' | 'TTVN';
export type Kind = 'wttv-cup' | 'ttvn-race' | 'open';

/** One competition class of an open tournament. */
export interface PlayClass {
  name: string;
  /** null = no limit or an unreadable one */
  ttrMin: number | null;
  ttrMax: number | null;
  /** Original text, only if the limit is unreadable */
  ttrText: string | null;
  /** German local time, YYYY-MM-DDTHH:MM */
  start: string;
  full: boolean;
}

export interface Tournament {
  id: string;
  federation: Federation;
  kind: Kind;
  title: string;
  organizer: string;
  region: string;
  openTo: string[];
  /** YYYY-MM-DD */
  startDate: string;
  endDate: string;
  /** HH:MM, series only */
  startTime: string | null;
  freeSpots: number | null;
  totalSpots: number | null;
  waiting: number | null;
  /** null for series and if the classes are unreadable */
  classes: PlayClass[] | null;
  /** German local time, YYYY-MM-DDTHH:MM */
  deadline: string | null;
  url: string;
}

export interface TournamentData {
  /** UTC, ISO 8601 */
  generatedAt: string;
  tournaments: Tournament[];
}
