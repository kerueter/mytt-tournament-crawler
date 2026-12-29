# Turnierfinder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A personal, phone-friendly site shows upcoming tournaments from WTTV and TTVN, filtered by region, weekday, tournament type, free spots and the user's own Q-TTR.

**Architecture:** A Node script in GitHub Actions reads the click-TT calendars and writes `tournaments.json`. A static site on GitHub Pages loads that file and filters in the browser. Parsing and filtering are pure functions; network and DOM stay at the edges.

**Tech Stack:** TypeScript, Node.js (running TypeScript directly), `node:test`, `node-html-parser`, `esbuild`, GitHub Actions and Pages.

**Spec:** `docs/superpowers/specs/2026-12-28-turnierfinder-design.md`

**Status:** Tasks 1 to 7 are implemented, except for the steps after the merge. Changes made along the way are listed under "Changes during implementation".

## Global Constraints

- Node: `engines.node` is `>=22.18`, workflows use `node-version: 'lts/*'`.
- Only runtime dependency: `node-html-parser`. Development: `typescript`, `esbuild`, `@types/node`. Nothing else.
- TypeScript without enums and parameter properties (`erasableSyntaxOnly`), imports with the `.ts` extension.
- User interface in German; everything else on GitHub in English.
- Times are German local time as text: `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM`. Only `generatedAt` is UTC (ISO).
- Tests never access click-TT.
- No personal names, phone numbers or e-mail addresses in `tournaments.json` or test data.
- Content from click-TT enters the page only through `textContent`, never through `innerHTML`.
- Requests to click-TT run one after another with a 400 ms pause, a 20 s timeout and the user agent `turnierfinder/1.0`.

## Review Focus

- Tournament across the turn of the year (30 Dec to 2 Jan): class dates without a year end up in the right year. → Task 3
- Deadline with free text ("… / Meldung an: name@example.org oder +49…"): only the date is taken. → Task 3
- Nonsensical or empty Q-TTR ("abc", ""): all classes appear, nothing disappears. → Task 5
- Damaged or outdated settings in the browser: the site starts with the defaults. → Task 5
- `tournaments.json` does not load: a clear error message instead of "no tournaments found". → Task 6

## Files

| File | Purpose |
|---|---|
| `src/shared/types.ts` | shared data types |
| `src/shared/filter.ts` | filter rules, sorting |
| `src/shared/settings.ts` | defaults, validation of saved settings |
| `src/crawl/calendar.ts` | calendar page → entries |
| `src/crawl/detail.ts` | detail page → tournament type, classes, deadline |
| `src/crawl/sources.ts` | months, series, URLs |
| `src/crawl/http.ts` | requests with pause and retry |
| `src/crawl/crawl.ts` | flow and plausibility check |
| `src/crawl/main.ts` | command line, writes `dist/tournaments.json` |
| `src/site/index.html`, `style.css`, `app.ts`, `render.ts` | user interface |
| `scripts/build.ts` | builds the site into `dist/` |
| `test/*.test.ts`, `test/fixtures/*` | tests and trimmed real pages |
| `.github/workflows/ci.yml`, `publish.yml` | checks, schedule and publication |

---

### Task 1: Does click-TT answer GitHub servers?

Decides whether approach A works.

**Files:** Create: `.github/workflows/reachability.yml` (removed in Task 7)

- [x] **Step 1: Add the workflow.** Trigger `push` on the feature branch, `permissions: {}`, one step that requests the WTTV and TTVN calendars for January 2027 once each with `curl` and checks for status 200 and `class="result-set"`.
- [x] **Step 2: Commit, push, read the result.** Expected: green run.
- [x] **Step 3: Stop if it is red.** If click-TT blocks GitHub, do not work around it; decide on the approach again (B or C in the spec).

---

### Task 2: New scaffold and calendar parsing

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
  ttrMin: number | null;   // null = no limit or an unreadable one
  ttrMax: number | null;
  ttrText: string | null;  // original text, only if unreadable
  start: string;           // YYYY-MM-DDTHH:MM
  full: boolean;
}
export interface Tournament {
  id: string; federation: Federation; kind: Kind;
  title: string; organizer: string; region: string;
  openTo: string[];
  startDate: string; endDate: string;
  startTime: string | null;                       // HH:MM, series only
  freeSpots: number | null; totalSpots: number | null; waiting: number | null;
  classes: PlayClass[] | null;                    // null for series and if unreadable
  deadline: string | null;                        // YYYY-MM-DDTHH:MM
  url: string;
}
export interface TournamentData { generatedAt: string; tournaments: Tournament[] }

// src/crawl/calendar.ts
export interface CalendarEntry extends Tournament { ageGroups: string }
export function parseCalendar(html: string, federation: Federation, kind: Kind): CalendarEntry[]
```

- [x] **Step 1: Replace the scaffold.** `package.json` with `"type": "module"` and the scripts `test`, `typecheck`, `crawl` and `build`. `tsconfig.json` with `strict`, `noEmit`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `module: nodenext` and the DOM library.
- [x] **Step 2: Create fixtures.** From real calendar pages, keep only `<table class="result-set">` with the header and the first three rows; `empty` has only the header.
- [x] **Step 3: Write the tests** in `test/calendar.test.ts`:
  - parses series dates
  - parses the waiting list
  - parses multi-day open tournaments
  - splits multiple entries in “offen für”
  - builds a complete URL without HTML entities
  - an empty month gives an empty list
  - fails if the table is missing
  - names a missing column
  - fails on an unreadable date
  - fails on a link to another host
- [x] **Step 4: Run them.** They fail because `calendar.ts` is missing.
- [x] **Step 5: Write `parseCalendar`.** Find columns by header text. Required: Termin, Turnier, Ort (Region), offen für, Altersklasse; for series also frei and Warteliste. Split `openTo` at `<br>`. A row with a tournament link but an unreadable date is an error. `classes` and `deadline` are `null` here.
- [x] **Step 6: Check.** `npm test && npm run typecheck` → green.
- [x] **Step 7: Add `ci.yml`.** On `pull_request` and `push` to `main`: `npm ci`, `npm run typecheck`, `npm test`. `permissions: contents: read`.
- [x] **Step 8: Commit**

---

### Task 3: Detail page parsing

**Files:** Create: `src/crawl/detail.ts`; Test: `test/detail.test.ts`, `test/fixtures/detail-{schledehausen,schlich}.html`

**Interfaces**
- Consumes: `PlayClass`
- Produces:

```ts
export interface Detail {
  type: 'open' | 'qualifying' | 'unknown'; // open / qualifying tournament / unreadable
  classes: PlayClass[] | null;
  deadline: string | null;
}
export function parseDetail(html: string, startDate: string, endDate: string): Detail
```

- [x] **Step 1: Create fixtures.** Tournaments 866240 (TTVN) and 831181 (WTTV). Keep only the heading, the "Turnierart" line, the "Konkurrenzen" table and the "Meldeschluss" line. Then check with `grep -nE '@|Telefon|Mobil|Kontakt|0[0-9]{6,}' test/fixtures/*` that no contact details are left.
- [x] **Step 2: Write the tests** in `test/detail.test.ts`:
  - parses only adult classes with TTR limits
  - drops doubles if there are singles
  - keeps doubles and teams if there are no singles
  - keeps classes without an age group in the name
  - only youth or senior classes: empty list instead of unknown
  - assigns classes to the right year around New Year
  - table without rows: classes unknown
  - unreadable class date: classes unknown
  - takes only the date from the deadline
  - understands other notations of the limit
  - no limit without a Q-TTR column
  - detects full classes
  - detects qualifying tournaments
  - an unreadable page gives “unknown” instead of an error
- [x] **Step 3: Run them.** They fail because `detail.ts` is missing.
- [x] **Step 4: Write `parseDetail`.** Drop classes whose name starts with Jugend, Jungen, Mädchen, Junior or Senior; keep all others (including "Damen", "Vorgabe-Turnier", "Hartbat"). If the Q-TTR column is missing, all three TTR fields are `null`. An unreadable date in an adult class sets `classes` to `null`.
- [x] **Step 5: Check.** `npm test && npm run typecheck` → green.
- [x] **Step 6: Commit**

---

### Task 4: Crawl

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

- [x] **Step 1: Tests for `sources`:**
  - requests six months per federation and calendar, plus the previous month
  - derives the series name from the requested year
  - previous month for open tournaments only, also in January
  - only next year's series may be missing
  - asks the right host for the right federation
- [x] **Step 2: Tests for `http`** with a fake `fetch` and `pauseMs: 0`:
  - retries on server errors
  - gives up after three attempts and names URL and status
  - retries after a connection error
  - reports a 404 immediately
- [x] **Step 3: Tests for `crawl`** with a fake `getPage` based on the fixtures:
  - combines calendar and detail page
  - allows a 404 for next year's series
  - fails on a 404 for this year's series
  - fails on any other error for next year's series
  - lists a tournament found in two months once
  - the same id in both federations means two tournaments
  - fetches details only for open tournaments with Damen/Herren
  - drops qualifying tournaments, keeps unknown types
  - drops open tournaments without an adult class
  - missing detail page: keeps the tournament, classes unknown
  - fails if no calendar has a single row
  - fails if there is no tournament for Damen/Herren at all
  - empty age group: keeps the tournament
  - output contains no internal fields
  - sorts by date and time
  - “today” follows German time
  - keeps a tournament that started last month until its last day
  - drops finished tournaments, keeps running ones
- [x] **Step 4: Run them** → they fail.
- [x] **Step 5: Write the three modules.** "Today" is the date in `Europe/Berlin`. Key against duplicates: `federation` + `id`. Output sorted by `startDate`, then `startTime`.
- [x] **Step 6: Write `main.ts`.** Writes `dist/tournaments.json` and prints the count per tournament type and the number of open tournaments without readable classes. On errors, print a message and exit with code 1 without writing a file.
- [x] **Step 7: Check.** `npm test && npm run typecheck` → green. Then one real run: `npm run crawl` → exit 0, all three types above 0. `grep -cE '@|\+49' dist/tournaments.json` → 0.
- [x] **Step 8: Commit**

---

### Task 5: Filter rules and settings

**Files:** Create: `src/shared/filter.ts`, `src/shared/settings.ts`; Test: `test/filter.test.ts`, `test/settings.test.ts`

**Interfaces**
- Consumes: `Tournament`, `PlayClass`, `Kind`
- Produces:

```ts
// settings.ts
export interface Filters {
  regions: string[]; weekdays: number[];   // 1 = Monday … 7 = Sunday
  kinds: Kind[]; hideFull: boolean; ttr: number | null;
}
export const DEFAULT_FILTERS: Filters
export function parseTtr(input: string): number | null       // integer 1–3000, otherwise null
export function loadFilters(raw: string | null): Filters     // never throws
// filter.ts
export interface Card { tournament: Tournament; day: string; time: string | null; classes: PlayClass[] | null }
export function selectCards(all: Tournament[], filters: Filters, now: string): Card[]  // now = local time YYYY-MM-DDTHH:MM
export function regionOptions(all: Tournament[], selected: string[]): string[]         // alphabetical (de), no duplicates
export function restriction(openTo: string[]): string | null
export function berlinNow(date: Date): string
```

- [x] **Step 1: Tests for `settings`:**
  - defaults
  - parseTtr only accepts sensible values
  - restores saved filters
  - an empty selection stays empty
  - unusable settings fall back to the defaults
  - replaces an invalid field and keeps valid ones
  - loaded defaults are a copy
- [x] **Step 2: Tests for `filter`** using the Schledehausen tournament from Task 3 as the example:
  - TTR 1580 shows only matching classes, sorted by start
  - limits are inclusive
  - without a TTR all five classes appear
  - hides an open tournament without a matching class
  - an unreadable limit always matches
  - team, doubles and mixed limits do not filter: they are often sums
  - unknown classes stay visible for any TTR
  - Saturday only: card is listed on Saturday with Saturday classes only
  - past classes drop out and the card moves to the next day
  - unknown classes count for all remaining days
  - days run across month and year boundaries
  - a series date disappears after its start time
  - weekday and kind apply to series too
  - selected regions only
  - hides full ones
  - an unknown number of spots does not count as full
  - TTR does not affect series dates
  - sorts by day, then time, cards without a time first
  - regionOptions: alphabetical, no duplicates, keeps selected regions
  - restriction only reports real restrictions
- [x] **Step 3: Run them** → they fail.
- [x] **Step 4: Write both modules.** `Card.time` is the start time for series, the earliest shown class on the day of the card for open tournaments, otherwise `null`.
- [x] **Step 5: Check.** `npm test && npm run typecheck` → green.
- [x] **Step 6: Commit**

---

### Task 6: User interface

**Files:** Create: `src/site/index.html`, `style.css`, `render.ts`, `app.ts`, `scripts/build.ts`; Test: `test/labels.test.ts`, `test/build.test.ts`

**Interfaces**
- Consumes: everything from Task 5, `TournamentData`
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

- [x] **Step 1: Write the tests** for labels and build:
  - classLabel shows the TTR limit
  - classLabel shows the name unless it is the standard singles class
  - classLabel shows team limits literally, even above 3000
  - days and times
  - deadline
  - free spots and waiting list
  - ageLabel shows the data age in German time
  - ageLabel turns stale after 24 hours
  - builds a complete site and keeps existing data
- [x] **Step 2: Run them** → they fail.
- [x] **Step 3: Write the page.** Layout as in the sketch in the spec. Filters are real buttons with `aria-pressed` or labelled inputs; changes apply at once and are stored under `turnierfinder.filters`. `+ Region` opens a list. Light and dark colour scheme. Cards:
  - Series: time, title, club and region, `13/16 frei` or `voll · 3 auf der Warteliste`
  - Open: date range, title, club and region, classes with day and time (full ones marked `voll`), deadline or `Meldeschluss vorbei`
  - `Offen für: …` if `restriction` returns something
  - `Klassen bitte bei click-TT prüfen` if `classes` is `null` for an open tournament
  - Link `Anmelden` in a new tab with `rel="noopener"`
- [x] **Step 4: Add the fixed texts.**
  - Empty: `Mit diesen Filtern gibt es gerade keine Turniere.` and the button `Filter zurücksetzen` (keeps the Q-TTR)
  - Load error: `Die Turnierdaten konnten nicht geladen werden. Bitte später noch einmal versuchen.`
  - Outdated: `Achtung: Die Daten sind älter als 24 Stunden. Freie Plätze bitte bei click-TT prüfen.`
- [x] **Step 5: Check.** `npm test && npm run typecheck && npm run build` → green.
- [x] **Step 6: Look at it in a browser.** Serve `dist/` under a subpath and check it at 390 and 1280 px, light and dark: no horizontal scrolling; the Q-TTR survives a reload; a blocked `tournaments.json` shows the load error; an old `generatedAt` shows the warning; all weekdays off shows the empty text and resetting helps. No console errors.
- [x] **Step 7: Commit**

---

### Task 7: Schedule and publication

**Files:** Create: `.github/workflows/publish.yml`; Modify: `README.md`, `.github/workflows/ci.yml` (also `npm run build`); Delete: `.github/workflows/reachability.yml`

- [x] **Step 1: Write `publish.yml`.**
  - Triggers: `schedule` with `17 4-19/3 * * *` (UTC, roughly 6 am to 9 pm in Germany), `push` to `main`, `workflow_dispatch`
  - `concurrency: { group: pages, cancel-in-progress: false }`
  - Job `build` (`contents: read`): `npm ci`, `npm test`, `npm run build`, `npm run crawl`, upload `dist/` as the Pages artifact
  - Job `deploy` (`pages: write`, `id-token: write`, environment `github-pages`): `actions/deploy-pages`
  - Job `keepalive` (`actions: write`), only on `schedule`: re-enable the workflow through the GitHub API
- [x] **Step 2: Rewrite the README:** purpose, site address, local commands, how it works, the one-time Pages setting, what to check when runs fail.
- [x] **Step 3: Check.** Both workflows are valid YAML; a fresh clone installs, passes all checks and builds; CI in the pull request is green.
- [x] **Step 4: Commit**
- [ ] **Step 5: After the merge** (by the owner; switch Pages to "GitHub Actions" first): `publish.yml` runs green on `main`, the site shows tournaments with a current timestamp, and the first scheduled run including `keepalive` succeeds.

---

## Changes during implementation

- `src/crawl/html.ts` (table helpers), `src/crawl/hosts.ts` (hosts), `src/shared/time.ts` (`berlinNow`), `src/shared/classes.ts` (team classes), `src/site/labels.ts` (texts) and `src/site/dom.ts` (elements) are separate files because several modules need them or to test them without a DOM.
- `parseDetail` returns an empty list if the classes are readable but none is for adults; the crawl drops such tournaments. `null` means unreadable only.
- The crawl already drops finished tournaments.
- The site reloads its data when its tab becomes visible again.
- Found in the final review: open tournaments are also requested for the previous month; TTR limits of team, doubles and mixed classes do not filter and are shown literally; the run fails if there is no tournament for Damen/Herren at all.
