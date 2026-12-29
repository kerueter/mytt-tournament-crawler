# Turnierfinder: relaunch of the MyTT Tournament Crawler

As of 2026-12-28 · Status: approved, extended during planning and review

## Purpose

A personal tool for finding tournaments. The site should show at a glance where the user can play
soon and nearby, without clicking through the WTTV and TTVN calendars one by one.

**Goals**

- Upcoming WTTV and TTVN tournaments in one list, easy to read on a phone.
- Series (andro WTTV-Cup, TTVN-Race) and open club tournaments.
- For open tournaments, only classes that match the user's own Q-TTR.
- Keeps running without maintenance, including across the turn of the year.

**Not included**

- Notifications, user accounts, registration on the site itself.
- Further federations, distance calculation, filtering by age group.

**This would be a failure**

- The site silently shows outdated or incomplete data.
- A suitable tournament disappears because a value could not be read.
- Somebody has to touch the code again at the turn of the year.

## Starting point

The previous app (Angular 15) still builds but shows nothing current:

- The 2023 series are hard-coded, and it only requests months up to December.
- click-TT sends no CORS headers. Requests went through a third-party demo proxy.

Checked against the real pages on 2026-12-28:

| Topic | Finding |
|---|---|
| Calendar | `/cgi-bin/WebObjects/nuLigaTTDE.woa/wa/tournamentCalendar` with `federation`, `date` (first of the month) and optional `circuit`; returns exactly one month |
| Series | `2027_Turnierserie` (WTTV) and `TTVN-Race 27` (TTVN); a series that does not exist yet returns HTTP 404 |
| Columns with series | Termin, Turnier, frei, Warteliste, Ort (Region), offen für, Altersklasse, Info |
| Columns without series | Termin, Turnier, Ort (Region), offen für, Altersklasse, Info |
| Date | Series: `Fr. 01.01.2027 09:55 Uhr`; open: `01.01.2027 - 03.01.2027` or `02.01.2027` |
| Overlap | Series dates are missing from the general calendar; no duplicates in the sample |
| Detail page, open | Classes with Q-TTR range, start and participant information, plus the deadline |
| Tournament type (detail page) | In the sample, 21 "offenes Turnier" and 30 "weiterführendes Turnier" (championships, often by qualification or invitation only) |
| Deadline | Usually date and time, sometimes followed by free text with private contact details |
| Detail page, series | no TTR limit |
| `robots.txt` | blocks player portraits and `nuDokument` among others, but not the tournament calendar |

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A, chosen** | GitHub Actions fetches the data regularly, GitHub Pages serves the site | no server, no new account, free; data up to a few hours old, site publicly reachable |
| B | A cloud service fetches the data when the site is opened | always current, but one more service to look after |
| C | Hosting at home | current and private, but needs remote access and own operation |

A was chosen, as was a **lean rewrite** in TypeScript and HTML instead of an Angular upgrade. A page
with one filtered list needs no framework, and fewer dependencies age more slowly.

During planning it turned out that the repository is already connected to Cloudflare Pages. GitHub
Pages was confirmed anyway; the Cloudflare connection will be removed.

## What the user sees

The interface is in German.

```
[Münsterland x] [OWL-Nord x] [+ Region]        Q-TTR: [1580]
[Mo] [Di] [Mi] [Do] [Fr] [Sa] [So]    [ ] Volle ausblenden
[WTTV-Cup] [TTVN-Race] [Offene]

FREITAG, 1. JANUAR
+----------------------------------+
| 20:00  andro WTTV-Cup            |
| TTG Netphen · Südwestfalen       |
| 13/15 frei            Anmelden > |
+----------------------------------+
+----------------------------------+
| 1.–3.1.  Goldener Schläger       |
| SV 28 Wissingen · Osnabrück-Land |
| bis 1850  Fr 18:30               |
| bis 1700  Sa 17:00               |
| Meldeschluss 31.12.   Anmelden > |
+----------------------------------+

Stand: heute, 14:00 Uhr
```

(Sample data; the regions do not match the selection shown.)

**Already decided:** cards by day; regions selectable on the site; filters for weekday, full
tournaments and tournament type; matching against the user's own TTR, which is stored only in the
browser.

**Rules**

- **Regions:** Münsterland, Ostwestfalen-Nord, Osnabrück-Stadt and Osnabrück-Land are preselected.
  All regions with current tournaments can be chosen; selected ones stay visible even if nothing is
  happening there.
- **Q-TTR:** A class matches if the value lies within its range (limits included). Open tournaments
  without a matching class disappear. Without a value, all classes appear. Series dates are not
  affected, nor are team, doubles and mixed classes, where the limit often applies to the sum.
- **Classes:** Open tournaments only appear if they have a class for adults. Youth and senior classes
  are not shown, and doubles only if there is no singles class (e.g. for team tournaments).
- **Qualifying tournaments** do not appear, only those of type "offenes Turnier". If the type cannot be
  read, the tournament is shown.
- **When in doubt, show it:** If classes or limits cannot be read, the tournament stays visible with
  the note "Klassen bitte bei click-TT prüfen".
- **Weekdays:** All seven are active at first. Open tournaments count for the days of their matching
  classes, or for all tournament days if those are unknown, and are listed under the first matching
  day that has not passed.
- **Hide full:** Off at first. Applies to series dates with 0 free spots and classes that click-TT
  marks as "0 freie Plätze". Otherwise the card shows "voll" and the length of the waiting list.
- **Restrictions:** If a tournament is not open to all of Germany, the card says so.
- **Anmelden** opens the tournament page on click-TT as before; registration continues from there via
  myTischtennis.
- The browser hides past tournaments. All filters are stored in the browser.
- **Empty list:** The site says that the filters leave nothing and offers to reset them.
- **Data age:** The time of the data is always shown. After 24 hours a clear warning appears at the top.

## How it works

```
GitHub Actions (every 3 h, 6 am to 9 pm)
   fetch ──> parse ──> tournaments.json ──┐
   build site ────────────────────────────┴─> GitHub Pages ──> browser filters
```

1. **Fetch:** the current month plus five more, per federation once in general and once per series, and
   for open tournaments also the previous month (click-TT lists a tournament only in the month it starts
   in). In addition, the detail pages of open adult tournaments. Requests
   run one after another with a short pause, about one minute per run. The series name is derived from the year of the requested
   month.
2. **Parse:** pure functions from HTML to data. Columns are found by their header, not their position.
3. **Filter:** pure functions without any reference to the interface.
4. **Interface:** one HTML page, light and dark colour scheme, system font.

Dates and times stay in German local time and are not converted to UTC. The JSON file contains no
names, phone numbers or e-mail addresses of contact persons; only the date is taken from the deadline.
Search engines are asked via `noindex` to skip the site.

**When something goes wrong**

| Case | Behaviour |
|---|---|
| Calendar page unreachable | two more attempts, then the run fails |
| Series returns 404 | an error in the current year, normal for the next year |
| Table or column missing, or no tournaments for Damen/Herren at all | the run fails |
| A single detail page missing | the tournament appears with a note instead of classes |

If a run fails, the last good version stays online, and GitHub reports the error according to the
user's notification settings.

**60-day rule:** GitHub disables schedules in public repositories after 60 days without activity. The
run is therefore meant to keep itself active through the GitHub API. Whether that is enough will only
show in operation; the alternative would be an occasional automatic commit. The 24-hour warning makes
an outage visible in any case.

## Technology

- TypeScript and Node.js (current LTS), `node:test` for tests.
- Dependencies only for parsing HTML, TypeScript and bundling the site.
- Angular, Karma and the old sources are removed. The history remains in Git.

**Tests:** parsing against saved real pages (contact details removed first), filter rules including the
turn of the year, and the finished site once in a browser at phone size. Tests run on every pull
request without access to click-TT.

## Order and risk

1. **First check whether click-TT answers requests from GitHub servers.** Done: it does.
2. Parsing, then filters, then the interface, then schedule and publication.

**Manual steps:** switch GitHub Pages to "GitHub Actions" once in the repository settings and merge the
pull request. The schedule only runs on `main`.
