/** For team, doubles and mixed classes the TTR limit often applies to the sum of all players. */
export function isTeamClass(name: string): boolean {
  return /Doppel|Mixed|Mannschaft/.test(name);
}
