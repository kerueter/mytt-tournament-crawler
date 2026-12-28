# Turnierfinder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eine persönliche, handytaugliche Seite zeigt kommende Turniere aus WTTV und TTVN, gefiltert nach Region, Wochentag, Turnierart, freien Plätzen und eigenem Q-TTR.

**Architecture:** Ein Node-Skript in GitHub Actions liest die click-TT-Kalender und schreibt `tournaments.json`. Eine statische Seite auf GitHub Pages lädt diese Datei und filtert im Browser. Auslesen und Filtern sind reine Funktionen, Netzwerk und DOM liegen am Rand.

**Tech Stack:** TypeScript, Node.js (direkt ausgeführtes TypeScript), `node:test`, `node-html-parser`, `esbuild`, GitHub Actions und Pages.

**Spec:** `docs/superpowers/specs/2026-12-28-turnierfinder-design.md`

## Global Constraints

- Node: `engines.node` ist `>=22.18`, in Workflows `node-version: 'lts/*'`.
- Einzige Laufzeitabhängigkeit: `node-html-parser`. Entwicklung: `typescript`, `esbuild`, `@types/node`. Sonst nichts.
- TypeScript ohne Enums und Parameter-Properties (`erasableSyntaxOnly`), Importe mit Endung `.ts`.
- Oberfläche und Meldungen auf Deutsch, Bezeichner im Code auf Englisch.
- Zeiten sind deutsche Ortszeit als Text: `YYYY-MM-DD` bzw. `YYYY-MM-DDTHH:MM`. Nur `generatedAt` ist UTC (ISO).
- Tests greifen nie auf click-TT zu.
- Keine Personennamen, Telefonnummern oder E-Mail-Adressen in `tournaments.json` oder in Testdaten.
- Inhalte von click-TT kommen nur über `textContent` in die Seite, nie über `innerHTML`.
- Anfragen an click-TT nacheinander mit 400 ms Pause, Zeitlimit 20 s, User-Agent `turnierfinder/1.0`.

## Review Focus

- Turnier über den Jahreswechsel (30.12.–02.01.): Klassentermine ohne Jahreszahl landen im richtigen Jahr. → Task 3
- Meldeschluss mit Freitext („… / Meldung an: name@example.org oder +49…“): nur das Datum wird übernommen. → Task 3
- Unsinniger oder leerer Q-TTR („abc“, „“): alle Klassen erscheinen, nichts verschwindet. → Task 5
- Beschädigte oder veraltete Einstellungen im Browser: Seite startet mit den Vorgaben. → Task 5
- `tournaments.json` lädt nicht: klare Fehlermeldung statt „keine Turniere gefunden“. → Task 6

## Dateien

| Datei | Aufgabe |
|---|---|
| `src/shared/types.ts` | gemeinsame Datentypen |
| `src/shared/filter.ts` | Filterregeln, Sortierung |
| `src/shared/settings.ts` | Vorgaben, Prüfen gespeicherter Einstellungen |
| `src/crawl/calendar.ts` | Kalenderseite → Einträge |
| `src/crawl/detail.ts` | Detailseite → Turnierart, Klassen, Meldeschluss |
| `src/crawl/sources.ts` | Monate, Serien, Adressen |
| `src/crawl/http.ts` | Abruf mit Pause und Wiederholung |
| `src/crawl/crawl.ts` | Ablauf und Plausibilitätsprüfung |
| `src/crawl/main.ts` | Kommandozeile, schreibt `dist/tournaments.json` |
| `src/site/index.html`, `style.css`, `app.ts`, `render.ts` | Oberfläche |
| `scripts/build.ts` | Seite nach `dist/` bauen |
| `test/*.test.ts`, `test/fixtures/*` | Tests und gekürzte echte Seiten |
| `.github/workflows/ci.yml`, `publish.yml` | Prüfung, Zeitplan und Veröffentlichung |

---

### Task 1: Antwortet click-TT auf GitHub-Server?

Entscheidet, ob Ansatz A trägt.

**Files:** Create: `.github/workflows/reachability.yml` (entfällt in Task 7)

- [ ] **Step 1: Workflow anlegen.** Trigger `push` auf `feature/happy-hypatia-pp3sfm`, `permissions: {}`, ein Schritt: per `curl -sS -m 20 -A turnierfinder/1.0` je einmal abrufen und prüfen, dass Status 200 ist und die Antwort `class="result-set"` enthält:
  - `https://wttv.click-tt.de/cgi-bin/WebObjects/nuLigaTTDE.woa/wa/tournamentCalendar?federation=WTTV&date=2027-01-01`
  - `https://ttvn.click-tt.de/cgi-bin/WebObjects/nuLigaTTDE.woa/wa/tournamentCalendar?federation=TTVN&date=2027-01-01`
- [ ] **Step 2: Committen, pushen, Ergebnis ansehen.** Erwartet: Lauf grün.
- [ ] **Step 3: Bei Rot anhalten.** Ist click-TT von GitHub aus gesperrt, nicht umgehen, sondern den Ansatz neu entscheiden (B oder C im Entwurf).

---

### Task 2: Neues Gerüst und Kalender auslesen

**Files:**
- Delete: `angular.json`, `package-lock.json`, `tsconfig.app.json`, `tsconfig.spec.json`, `.vscode/`, `src/app/`, `src/assets/`, `src/index.html`, `src/main.ts`, `src/styles.scss`
- Move: `src/favicon.ico` → `src/site/favicon.ico`
- Replace: `package.json`, `tsconfig.json`; Modify: `.gitignore`
- Create: `src/shared/types.ts`, `src/crawl/calendar.ts`, `.github/workflows/ci.yml`
- Test: `test/calendar.test.ts`, `test/fixtures/calendar-{wttv-series,ttvn-series,wttv-open,empty}.html`

**Interfaces — Produces:**

```ts
// src/shared/types.ts
export type Federation = 'WTTV' | 'TTVN';
export type Kind = 'wttv-cup' | 'ttvn-race' | 'open';
export interface PlayClass {
  name: string;            // "Erwachsene Einzel"
  ttrMin: number | null;   // null = keine oder unlesbare Grenze
  ttrMax: number | null;
  ttrText: string | null;  // Originaltext, nur wenn unlesbar
  start: string;           // YYYY-MM-DDTHH:MM
  full: boolean;
}
export interface Tournament {
  id: string; federation: Federation; kind: Kind;
  title: string; organizer: string; region: string;
  openTo: string[];
  startDate: string; endDate: string;
  startTime: string | null;                       // HH:MM, nur Serien
  freeSpots: number | null; totalSpots: number | null; waiting: number | null;
  classes: PlayClass[] | null;                    // null bei Serien und wenn unlesbar
  deadline: string | null;                        // YYYY-MM-DDTHH:MM
  url: string;
}
export interface TournamentData { generatedAt: string; tournaments: Tournament[] }

// src/crawl/calendar.ts
export interface CalendarEntry extends Tournament { ageGroups: string }
export function parseCalendar(html: string, federation: Federation, kind: Kind): CalendarEntry[]
```

- [ ] **Step 1: Gerüst umstellen.** `package.json` mit `"type": "module"` und Skripten `test` (`node --test "test/**/*.test.ts"`), `typecheck` (`tsc --noEmit`), `crawl` (`node src/crawl/main.ts`), `build` (`node scripts/build.ts`). `tsconfig.json`: `strict`, `noEmit`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `module: nodenext`, `lib` mit `DOM`.
- [ ] **Step 2: Testseiten anlegen.** Aus echten Kalenderseiten nur `<table class="result-set">` mit Kopfzeile und den ersten drei Zeilen übernehmen; `empty` hat nur die Kopfzeile. Quellen: Januar 2027, Serien `2027_Turnierserie` und `TTVN-Race 27`, dazu der allgemeine WTTV-Kalender.
- [ ] **Step 3: Tests schreiben.**

```ts
test('liest Serientermine', () => {
  const [first, ...rest] = parseCalendar(fixture('calendar-wttv-series'), 'WTTV', 'wttv-cup');
  assert.equal(rest.length, 2);
  assert.deepEqual(
    [first.id, first.title, first.organizer, first.region, first.startDate, first.endDate, first.startTime],
    ['871017', 'andro WTTV-Cup 2027', 'TTSF Glehn', 'Niederrhein', '2027-01-01', '2027-01-01', '09:55']);
  assert.deepEqual([first.freeSpots, first.totalSpots, first.waiting], [13, 16, 0]);
  assert.deepEqual(first.openTo, ['ITTF']);
});
test('liest die Warteliste', () => {
  const [first] = parseCalendar(fixture('calendar-ttvn-series'), 'TTVN', 'ttvn-race');
  assert.deepEqual([first.freeSpots, first.totalSpots, first.waiting], [0, 16, 3]);
});
test('liest mehrtägige offene Turniere', () => {
  const [first] = parseCalendar(fixture('calendar-wttv-open'), 'WTTV', 'open');
  assert.deepEqual(
    [first.id, first.organizer, first.startDate, first.endDate, first.startTime, first.freeSpots, first.ageGroups],
    ['831181', 'TTC DJK 1948 Schlich', '2027-01-01', '2027-01-03', null, null, 'Damen/Herren']);
  assert.ok(first.url.startsWith('https://wttv.click-tt.de/cgi-bin/'));
});
test('leerer Monat ergibt leere Liste', () =>
  assert.deepEqual(parseCalendar(fixture('calendar-empty'), 'WTTV', 'wttv-cup'), []));
test('fehlende Tabelle ist ein Fehler', () =>
  assert.throws(() => parseCalendar('<html></html>', 'WTTV', 'open'), /Tabelle/));
test('fehlende Spalte wird genannt', () =>
  assert.throws(() => parseCalendar(fixture('calendar-wttv-open').replace('Ort (Region)', 'X'), 'WTTV', 'open'), /Ort \(Region\)/));
```

- [ ] **Step 4: Tests laufen lassen.** `npm test` → schlägt fehl, `calendar.ts` fehlt.
- [ ] **Step 5: `parseCalendar` schreiben.** Spalten über Kopftexte finden. Pflicht: Termin, Turnier, Ort (Region), offen für, Altersklasse; bei Serien auch frei und Warteliste. `openTo` an `<br>` trennen. Eine Zeile mit Turnierlink, aber unlesbarem Termin ist ein Fehler. `classes` und `deadline` sind hier `null`.
- [ ] **Step 6: Prüfen.** `npm test && npm run typecheck` → alles grün.
- [ ] **Step 7: `ci.yml` anlegen.** Bei `pull_request` und `push` auf `main`: `npm ci`, `npm run typecheck`, `npm test`. `permissions: contents: read`.
- [ ] **Step 8: Commit** `feat: Angular durch schlankes Gerüst ersetzen, Kalender auslesen`

---

### Task 3: Detailseiten auslesen

**Files:** Create: `src/crawl/detail.ts`; Test: `test/detail.test.ts`, `test/fixtures/detail-{schledehausen,schlich}.html`

**Interfaces**
- Consumes: `PlayClass`
- Produces:

```ts
export interface Detail {
  type: 'open' | 'qualifying' | 'unknown'; // offenes / weiterführendes Turnier / nicht lesbar
  classes: PlayClass[] | null;
  deadline: string | null;
}
export function parseDetail(html: string, startDate: string, endDate: string): Detail
```

- [ ] **Step 1: Testseiten anlegen.** Turniere 866240 (TTVN) und 831181 (WTTV). Nur Überschrift, Zeile „Turnierart“, Tabelle „Konkurrenzen“ und Zeile „Meldeschluss“ übernehmen. Danach mit `grep -nE '@|Telefon|Mobil|Kontakt|0[0-9]{6,}' test/fixtures/*` prüfen: keine Treffer.
- [ ] **Step 2: Tests schreiben.** `page(...)` ist ein kleiner Helfer im Test, der eine Detailseite mit einer Klasse und einem Meldeschluss-Text erzeugt.

```ts
test('liest nur Erwachsenenklassen mit TTR-Grenzen', () => {
  const d = parseDetail(fixture('detail-schledehausen'), '2027-01-01', '2027-01-03');
  assert.equal(d.type, 'open');
  assert.equal(d.deadline, '2026-12-31T22:00');
  assert.deepEqual(d.classes!.map(c => [c.name, c.ttrMin, c.ttrMax, c.start]), [
    ['Erwachsene Einzel', 0, 1300, '2027-01-03T14:00'],
    ['Erwachsene Einzel', 0, 1850, '2027-01-01T18:30'],
    ['Erwachsene Einzel', 0, 1450, '2027-01-02T10:30'],
    ['Erwachsene Einzel', 0, 1700, '2027-01-02T17:00'],
    ['Erwachsene Einzel', 0, 1600, '2027-01-03T11:30'],
  ]);
});
test('lässt Doppel weg, wenn es Einzel gibt', () => {
  const d = parseDetail(fixture('detail-schlich'), '2027-01-01', '2027-01-03');
  assert.ok(d.classes!.every(c => !c.name.includes('Doppel')));
  assert.deepEqual([d.classes![0].ttrMin, d.classes![0].ttrMax], [1601, 3000]);
});
test('behält Doppel und Mannschaft, wenn es kein Einzel gibt', () => {
  for (const name of ['Erwachsene Doppel', 'Erwachsene Mannschaft'])
    assert.equal(parseDetail(page({ name }), '2027-01-01', '2027-01-01').classes!.length, 1);
});
test('ordnet Klassen beim Jahreswechsel dem richtigen Jahr zu', () => {
  const start = (when: string) => parseDetail(page({ when }), '2026-12-30', '2027-01-02').classes![0].start;
  assert.equal(start('Mi. 30.12. 18:00 Uhr'), '2026-12-30T18:00');
  assert.equal(start('Sa. 02.01. 10:00 Uhr'), '2027-01-02T10:00');
});
test('übernimmt vom Meldeschluss nur das Datum', () => {
  const deadline = (text: string) => parseDetail(page({ deadline: text }), '2027-01-01', '2027-01-01').deadline;
  assert.equal(deadline('31.12.2026 22:00 / Meldung an: name@example.org oder +4900000'), '2026-12-31T22:00');
  assert.equal(deadline('s. Einladung'), null);
});
test('versteht andere Schreibweisen der Grenze', () => {
  const cls = (ttr: string) => parseDetail(page({ ttr }), '2027-01-01', '2027-01-01').classes![0];
  assert.deepEqual([cls('bis 2000').ttrMin, cls('bis 2000').ttrMax], [0, 2000]);
  assert.deepEqual([cls('1. BK, 2. und 1. BL').ttrMax, cls('1. BK, 2. und 1. BL').ttrText], [null, '1. BK, 2. und 1. BL']);
});
test('erkennt volle Klassen und weiterführende Turniere', () => {
  assert.equal(parseDetail(page({ players: '0 freie Plätze' }), '2027-01-01', '2027-01-01').classes![0].full, true);
  assert.equal(parseDetail(page({ type: 'weiterführendes Turnier' }), '2027-01-01', '2027-01-01').type, 'qualifying');
});
test('unlesbare Seite ergibt „unbekannt“ statt Fehler', () =>
  assert.deepEqual(parseDetail('<html></html>', '2027-01-01', '2027-01-01'), { type: 'unknown', classes: null, deadline: null }));
```

- [ ] **Step 3: Tests laufen lassen.** → schlagen fehl, `detail.ts` fehlt.
- [ ] **Step 4: `parseDetail` schreiben.** Klassen, deren Name mit Jugend, Jungen, Mädchen, Junior oder Senior beginnt, entfallen; alle anderen bleiben (auch „Damen“, „Vorgabe-Turnier“, „Hartbat“). Bleibt keine übrig, ist `classes` `null`. Fehlt die Spalte Q-TTR, sind alle drei TTR-Felder `null`. Ein unlesbarer Termin in einer Erwachsenenklasse setzt `classes` auf `null`.
- [ ] **Step 5: Prüfen.** `npm test && npm run typecheck` → grün.
- [ ] **Step 6: Commit** `feat: Klassen, TTR-Grenzen und Meldeschluss auslesen`

---

### Task 4: Abruf

**Files:** Create: `src/crawl/sources.ts`, `http.ts`, `crawl.ts`, `main.ts`; Test: `test/sources.test.ts`, `test/http.test.ts`, `test/crawl.test.ts`

**Interfaces**
- Consumes: `parseCalendar`, `CalendarEntry`, `parseDetail`, `TournamentData`
- Produces:

```ts
// sources.ts
export interface Source { federation: Federation; kind: Kind; url: string; optional: boolean }
export function calendarSources(today: string): Source[]   // today = YYYY-MM-DD
// http.ts
export class NotFoundError extends Error {}
export type GetPage = (url: string) => Promise<string>;
export function createGetPage(options?: { fetch?: typeof fetch; pauseMs?: number }): GetPage
// crawl.ts
export function crawl(getPage: GetPage, now: Date): Promise<TournamentData>
```

- [ ] **Step 1: Tests für `sources`.** `calendarSources('2026-12-28')` liefert 24 Einträge für die Monate `2026-12-01` bis `2027-05-01`; im Dezember die Serien `2026_Turnierserie` und `TTVN-Race 26`, danach `2027_Turnierserie` und `TTVN-Race 27`. `optional` ist nur bei Serien des Folgejahres `true`.
- [ ] **Step 2: Tests für `http`** mit falschem `fetch` und `pauseMs: 0`: Antwortfolge 500, 500, 200 gelingt; dreimal 500 schlägt nach genau drei Versuchen fehl; 404 wirft sofort `NotFoundError` ohne Wiederholung.
- [ ] **Step 3: Tests für `crawl`** mit falschem `getPage` aus den Testseiten:

```ts
test('404 einer Serie im Folgejahr ist erlaubt, im laufenden Jahr nicht')
test('dasselbe Turnier in zwei Monaten erscheint einmal')
test('ruft Details nur für offene Turniere mit Damen/Herren ab')
test('lässt weiterführende Turniere weg, unbekannte bleiben')
test('fehlende Detailseite: Turnier bleibt mit classes === null')
test('keine einzige Zeile in allen Kalendern ist ein Fehler')
test('Ausgabe enthält kein Feld ageGroups')
```

- [ ] **Step 4: Tests laufen lassen** → schlagen fehl.
- [ ] **Step 5: Die drei Module schreiben.** „Heute“ ist das Datum in `Europe/Berlin`. Schlüssel gegen Dubletten: `federation` + `id`. Ausgabe nach `startDate`, dann `startTime` sortiert.
- [ ] **Step 6: `main.ts` schreiben.** Schreibt `dist/tournaments.json` und gibt Anzahl je Turnierart sowie Zahl der Detailseiten ohne Klassen aus. Bei Fehlern Meldung und Exit-Code 1, ohne Datei zu schreiben.
- [ ] **Step 7: Prüfen.** `npm test && npm run typecheck` → grün. Dann einmal echt: `npm run crawl` → Exit 0, alle drei Turnierarten mit mehr als 0 Einträgen. `grep -cE '@|\+49' dist/tournaments.json` → 0.
- [ ] **Step 8: Commit** `feat: Turniere aus WTTV und TTVN abrufen`

---

### Task 5: Filterregeln und Einstellungen

**Files:** Create: `src/shared/filter.ts`, `src/shared/settings.ts`; Test: `test/filter.test.ts`, `test/settings.test.ts`

**Interfaces**
- Consumes: `Tournament`, `PlayClass`, `Kind`
- Produces:

```ts
// settings.ts
export interface Filters {
  regions: string[]; weekdays: number[];   // 1 = Montag … 7 = Sonntag
  kinds: Kind[]; hideFull: boolean; ttr: number | null;
}
export const DEFAULT_FILTERS: Filters
export function parseTtr(input: string): number | null       // ganze Zahl 1–3000, sonst null
export function loadFilters(raw: string | null): Filters     // wirft nie
// filter.ts
export interface Card { tournament: Tournament; day: string; time: string | null; classes: PlayClass[] | null }
export function selectCards(all: Tournament[], filters: Filters, now: string): Card[]  // now = Ortszeit YYYY-MM-DDTHH:MM
export function regionOptions(all: Tournament[], selected: string[]): string[]         // alphabetisch (de), ohne Dubletten
export function restriction(openTo: string[]): string | null
export function berlinNow(date: Date): string
```

- [ ] **Step 1: Tests für `settings`.** Vorgaben: Regionen `Münsterland`, `Ostwestfalen-Nord`, `Osnabrück-Stadt`, `Osnabrück-Land`; alle Wochentage; alle Arten; `hideFull: false`; `ttr: null`. `parseTtr`: `'1580'` → 1580; `''`, `'abc'`, `'0'`, `'99999'` → `null`. `loadFilters`: `null`, `'{kaputt'`, `'[]'` und `'{"regions":5}'` ergeben die Vorgaben; ein einzelnes ungültiges Feld wird ersetzt, gültige bleiben.
- [ ] **Step 2: Tests für `filter`.** Das Turnier Schledehausen aus Task 3 dient als Beispiel (`now = '2026-12-28T12:00'`):

```ts
test('TTR 1580 zeigt nur passende Klassen, Grenzen eingeschlossen') // bis 1850 Fr, bis 1700 Sa, bis 1600 So; bei 1600 bleibt "bis 1600"
test('ohne TTR erscheinen alle fünf Klassen')
test('offenes Turnier ohne passende Klasse verschwindet')           // TTR 1900
test('unlesbare Grenze passt immer')
test('classes === null bleibt bei jedem TTR sichtbar')
test('nur Samstag gewählt: Karte steht unter 2027-01-02 und zeigt nur Samstagsklassen')
test('vergangene Klassen entfallen, Karte rückt auf den nächsten Tag') // now = 2027-01-02T00:00
test('classes === null zählt für alle Turniertage, vergangene ausgenommen')
test('Serientermin verschwindet nach seiner Startzeit')
test('volle ausblenden: Serie mit 0 frei und Turnier mit nur vollen Klassen verschwinden')
test('TTR beeinflusst Serientermine nicht')
test('sortiert nach Tag, dann Uhrzeit, Karten ohne Uhrzeit zuerst')
test('gewählte Region ohne Termine bleibt in regionOptions')
test('restriction: null bei Deutschland, ITTF oder ETTU, sonst Liste') // ['Niedersachsen','eingeladene Spieler'] → 'Niedersachsen, eingeladene Spieler'
test('berlinNow rechnet Sommer- und Winterzeit')                    // 2027-01-01T23:30Z → 2027-01-02T00:30; 2027-07-01T22:30Z → 2027-07-02T00:30
```

- [ ] **Step 3: Tests laufen lassen** → schlagen fehl.
- [ ] **Step 4: Beide Module schreiben.** `Card.time` ist bei Serien die Startzeit, bei offenen Turnieren die früheste gezeigte Klasse am Tag der Karte, sonst `null`.
- [ ] **Step 5: Prüfen.** `npm test && npm run typecheck` → grün.
- [ ] **Step 6: Commit** `feat: Filterregeln und gespeicherte Einstellungen`

---

### Task 6: Oberfläche

**Files:** Create: `src/site/index.html`, `style.css`, `render.ts`, `app.ts`, `scripts/build.ts`; Test: `test/labels.test.ts`, `test/build.test.ts`

**Interfaces**
- Consumes: alles aus Task 5, `TournamentData`
- Produces:

```ts
// render.ts
export function classLabel(c: PlayClass): string
export function dayHeading(day: string): string                      // 'Freitag, 1. Januar'
export function ageLabel(generatedAt: string, now: Date): { text: string; stale: boolean }
export function renderCards(target: HTMLElement, cards: Card[]): void
// scripts/build.ts
export function build(outDir: string): Promise<void>                 // index.html, app.js, style.css, favicon.ico
```

- [ ] **Step 1: Tests schreiben.** `classLabel`: Erwachsene Einzel 0–1700 → `bis 1700`; 1601–3000 → `ab 1601`; 1601–1800 → `1601 bis 1800`; 0–3000 → `ohne TTR-Grenze`; Damen Einzel 0–1500 → `Damen Einzel, bis 1500`; Text „1. BK“ → `1. BK`. `ageLabel`: `stale` bei 23:59 h `false`, bei 24:01 h `true`; am selben Tag `Stand: heute, 14:00 Uhr`, sonst `Stand: 27.12., 14:00 Uhr`. `build` in ein temporäres Verzeichnis: alle vier Dateien vorhanden, `index.html` enthält `noindex`, `lang="de"` und nur relative Pfade.
- [ ] **Step 2: Tests laufen lassen** → schlagen fehl.
- [ ] **Step 3: Seite schreiben.** Aufbau wie die Skizze im Entwurf. Filter als echte Schaltflächen mit `aria-pressed` bzw. Eingabefelder mit Beschriftung, Änderungen wirken sofort und werden unter `turnierfinder.filters` gespeichert. `+ Region` öffnet eine Auswahlliste. Helles und dunkles Farbschema über `prefers-color-scheme`. Karten:
  - Serie: Uhrzeit, Titel, Verein und Region, `13/16 frei` oder `voll · 3 auf der Warteliste`
  - Offen: Zeitraum, Titel, Verein und Region, Klassen mit Tag und Uhrzeit (volle mit `voll`), Meldeschluss oder `Meldeschluss vorbei`
  - `Offen für: …`, wenn `restriction` etwas liefert
  - `Klassen bitte bei click-TT prüfen`, wenn `classes` bei offenen Turnieren `null` ist
  - Link `Anmelden` in neuem Tab mit `rel="noopener"`
- [ ] **Step 4: Feste Texte einbauen.**
  - Leer: `Mit diesen Filtern gibt es gerade keine Turniere.` und Schaltfläche `Filter zurücksetzen` (behält den Q-TTR)
  - Ladefehler: `Die Turnierdaten konnten nicht geladen werden. Bitte später noch einmal versuchen.`
  - Veraltet: `Achtung: Die Daten sind älter als 24 Stunden. Freie Plätze bitte bei click-TT prüfen.`
- [ ] **Step 5: Prüfen.** `npm test && npm run typecheck && npm run build` → grün.
- [ ] **Step 6: Im Browser ansehen.** `dist/` lokal unter einem Unterpfad ausliefern und mit dem vorinstallierten Playwright (keine Projektabhängigkeit) bei 390 und 1280 px Breite, hell und dunkel prüfen: kein seitliches Scrollen; Q-TTR 1580 und Neuladen behält den Wert; `tournaments.json` blockiert zeigt den Ladefehler; `generatedAt` von vorgestern zeigt die Warnung; alle Wochentage aus zeigt den Leertext, Zurücksetzen hilft. Keine Fehler in der Konsole.
- [ ] **Step 7: Commit** `feat: Oberfläche mit Karten und Filtern`

---

### Task 7: Zeitplan und Veröffentlichung

**Files:** Create: `.github/workflows/publish.yml`; Modify: `README.md`, `.github/workflows/ci.yml` (zusätzlich `npm run build`); Delete: `.github/workflows/reachability.yml`

- [ ] **Step 1: `publish.yml` schreiben.**
  - Trigger: `schedule` mit `17 4-19/3 * * *` (UTC, entspricht etwa 6–21 Uhr), `push` auf `main`, `workflow_dispatch`
  - `concurrency: { group: pages, cancel-in-progress: false }`
  - Job `build` (`contents: read`): `npm ci`, `npm test`, `npm run build`, `npm run crawl`, `dist/` als Pages-Artefakt hochladen
  - Job `deploy` (`pages: write`, `id-token: write`, Umgebung `github-pages`): `actions/deploy-pages`
  - Job `keepalive` (`actions: write`), nur bei `schedule`: `gh api -X PUT "repos/$GITHUB_REPOSITORY/actions/workflows/publish.yml/enable"`
- [ ] **Step 2: README neu schreiben** (deutsch): Zweck, Adresse der Seite, lokale Befehle, Ablauf, einmalige Pages-Einstellung, was bei roten Läufen zu prüfen ist.
- [ ] **Step 3: Prüfen.** Beide Workflows sind gültiges YAML; `npm ci && npm run typecheck && npm test && npm run build` in frischem Klon → grün; CI im Pull Request grün.
- [ ] **Step 4: Commit** `feat: Seite automatisch aktualisieren und veröffentlichen`
- [ ] **Step 5: Nach dem Merge** (durch den Eigentümer; Pages vorher auf „GitHub Actions“ stellen): `publish.yml` läuft auf `main` grün, die Seite zeigt Turniere mit aktuellem Stand, und der erste geplante Lauf einschließlich `keepalive` ist erfolgreich.
