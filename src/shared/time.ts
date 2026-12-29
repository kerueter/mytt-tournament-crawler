const BERLIN = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Berlin',
  dateStyle: 'short',
  timeStyle: 'short',
});

/** German local time as YYYY-MM-DDTHH:MM, directly comparable with tournament dates. */
export function berlinNow(date: Date): string {
  return BERLIN.format(date).replace(' ', 'T');
}
