# Turnierfinder

Persönliche Übersicht über kommende Tischtennisturniere in WTTV und TTVN: andro WTTV-Cup,
TTVN-Race und offene Vereinsturniere. Filtern lässt sich nach Region, Wochentag, Turnierart,
freien Plätzen und dem eigenen Q-TTR. Die Filter bleiben im Browser gespeichert.

Seite: <https://kerueter.github.io/mytt-tournament-crawler/>

## So funktioniert es

click-TT bietet keine Schnittstelle. Deshalb liest GitHub Actions tagsüber etwa alle drei Stunden
die öffentlichen Turnierkalender aus, schreibt `tournaments.json` und veröffentlicht sie zusammen
mit der Seite auf GitHub Pages. Gefiltert wird im Browser.

| Ordner | Inhalt |
|---|---|
| `src/crawl` | Abruf und Auslesen von click-TT |
| `src/shared` | Datentypen und Filterregeln |
| `src/site` | Oberfläche |
| `test` | Tests, arbeiten nur mit gespeicherten Seiten |

## Entwickeln

Benötigt Node.js 22.18 oder neuer.

```sh
npm ci
npm test
npm run typecheck
npm run build                      # Seite nach dist/
npm run crawl                      # echte Turniere nach dist/, dauert etwa eine Minute
npx esbuild --servedir=dist        # Seite lokal ansehen
```

## Einmalig einrichten

Unter **Settings → Pages → Build and deployment** als Quelle **GitHub Actions** wählen. Danach
unter **Actions → Seite aktualisieren** den Ablauf einmal von Hand starten.

## Wenn etwas nicht stimmt

Schlägt ein Abruf fehl, bleibt die letzte Fassung online, und nach 24 Stunden warnt die Seite vor
alten Daten. Unter **Actions → Seite aktualisieren** steht der Grund:

- **„Tabelle …“ oder „Spalten fehlen …“**: click-TT hat den Aufbau geändert, `src/crawl` anpassen.
- **„Status 404“ bei einer Serie**: Die Serie heißt anders als erwartet, siehe `src/crawl/sources.ts`.
- **„Abruf fehlgeschlagen“**: click-TT war nicht erreichbar, der nächste Lauf versucht es erneut.
- **Keine Läufe mehr**: GitHub hat den Zeitplan abgeschaltet, dort wieder aktivieren.
