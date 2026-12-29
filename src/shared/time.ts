const BERLIN = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Berlin',
  dateStyle: 'short',
  timeStyle: 'short',
});

/** Deutsche Ortszeit als YYYY-MM-DDTHH:MM, direkt vergleichbar mit Turnierterminen. */
export function berlinNow(date: Date): string {
  return BERLIN.format(date).replace(' ', 'T');
}
