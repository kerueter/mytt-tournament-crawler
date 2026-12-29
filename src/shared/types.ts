export type Federation = 'WTTV' | 'TTVN';
export type Kind = 'wttv-cup' | 'ttvn-race' | 'open';

/** Eine Konkurrenz eines offenen Turniers. */
export interface PlayClass {
  name: string;
  /** null = keine oder unlesbare Grenze */
  ttrMin: number | null;
  ttrMax: number | null;
  /** Originaltext, nur wenn die Grenze unlesbar ist */
  ttrText: string | null;
  /** Deutsche Ortszeit, YYYY-MM-DDTHH:MM */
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
  /** HH:MM, nur bei Serien */
  startTime: string | null;
  freeSpots: number | null;
  totalSpots: number | null;
  waiting: number | null;
  /** null bei Serien und wenn die Klassen unlesbar sind */
  classes: PlayClass[] | null;
  /** Deutsche Ortszeit, YYYY-MM-DDTHH:MM */
  deadline: string | null;
  url: string;
}

export interface TournamentData {
  /** UTC, ISO 8601 */
  generatedAt: string;
  tournaments: Tournament[];
}
