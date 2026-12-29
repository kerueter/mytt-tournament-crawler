/** Bei Mannschaft, Doppel und Mixed gilt die TTR-Grenze oft für die Summe aller Spieler. */
export function isTeamClass(name: string): boolean {
  return /Doppel|Mixed|Mannschaft/.test(name);
}
