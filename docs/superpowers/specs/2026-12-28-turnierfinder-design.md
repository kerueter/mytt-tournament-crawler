# Turnierfinder: Neuauflage des MyTT Tournament Crawlers

Stand: 28.12.2026 · Status: freigegeben, bei der Planung ergänzt

## Worum es geht

Persönliches Werkzeug für die Turniersuche. Die Seite soll auf einen Blick
zeigen, wo das demnächst in der Nähe möglich ist, ohne die Kalender von WTTV und
TTVN einzeln durchzuklicken.

**Ziele**

- Kommende Termine aus WTTV und TTVN in einer Liste, gut lesbar auf dem Handy.
- Serien (andro WTTV-Cup, TTVN-Race) und offene Vereinsturniere.
- Bei offenen Turnieren nur Klassen, die zum eigenen Q-TTR passen.
- Läuft ohne Pflege weiter, auch über den Jahreswechsel.

**Nicht enthalten**

- Benachrichtigungen, Benutzerkonten, Anmeldung direkt auf der Seite.
- Weitere Verbände, Entfernungsberechnung, Filter nach Altersklasse.

**Das wäre ein Fehlschlag**

- Die Seite zeigt still veraltete oder unvollständige Daten.
- Ein passendes Turnier verschwindet, weil eine Angabe nicht gelesen werden konnte.
- Zum Jahreswechsel muss wieder jemand in den Code.

## Ausgangslage

Die bisherige App (Angular 15) lässt sich noch bauen, zeigt aber nichts Aktuelles:

- Die Serien von 2023 sind fest eingetragen, abgefragt wird nur bis Dezember.
- click-TT sendet keine CORS-Freigabe. Der Abruf lief über einen fremden Demo-Proxy.

Am 28.12.2026 an den echten Seiten geprüft:

| Thema | Befund |
|---|---|
| Kalender | `/cgi-bin/WebObjects/nuLigaTTDE.woa/wa/tournamentCalendar` mit `federation`, `date` (Monatserster) und optional `circuit`; liefert genau einen Monat |
| Serien | `2027_Turnierserie` (WTTV) und `TTVN-Race 27` (TTVN); noch nicht angelegte Serie ergibt HTTP 404 |
| Spalten mit Serie | Termin, Turnier, frei, Warteliste, Ort (Region), offen für, Altersklasse, Info |
| Spalten ohne Serie | Termin, Turnier, Ort (Region), offen für, Altersklasse, Info |
| Termin | Serie: `Fr. 01.01.2027 09:55 Uhr`; offen: `01.01.2027 - 03.01.2027` oder `02.01.2027` |
| Überschneidung | Serientermine fehlen im allgemeinen Kalender, in der Stichprobe keine Dubletten |
| Detailseite offen | Klassen mit Q-TTR-Bereich, Termin und Teilnehmerangabe, dazu Meldeschluss |
| Turnierart (Detailseite) | in der Stichprobe 21 „offenes Turnier“, 30 „weiterführendes Turnier“ (Meisterschaften, oft nur mit Qualifikation oder Einladung) |
| Meldeschluss | meist Datum mit Uhrzeit, danach teils Freitext mit privaten Kontaktdaten |
| Detailseite Serie | keine TTR-Grenze |
| `robots.txt` | sperrt u. a. Spielerporträts und `nuDokument`, nicht den Turnierkalender |

## Ansätze

| | Ansatz | Abwägung |
|---|---|---|
| **A, gewählt** | GitHub Actions holt die Daten regelmäßig, GitHub Pages liefert die Seite | kein Server, kein neues Konto, kostenlos; Daten bis zu einige Stunden alt, Seite öffentlich erreichbar |
| B | Cloud-Dienst holt die Daten beim Öffnen | immer aktuell, aber ein weiteres Konto und ein weiterer Dienst |
| C | Betrieb zu Hause | aktuell und privat, aber Fernzugriff und eigener Betrieb nötig |

Gewählt wurde A, ebenso eine **schlanke Neufassung** in TypeScript und HTML
statt einer Angular-Aktualisierung. Eine Seite mit einer gefilterten Liste braucht
kein Framework, und weniger Abhängigkeiten veralten langsamer.

## Was man sieht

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

(Beispieldaten, die Regionen passen nicht zur gezeigten Auswahl.)

**Bereits entschieden:** Karten nach Tag; Regionen auf der Seite wählbar; Filter
für Wochentage, volle Termine und Turnierart; Abgleich mit dem eigenen TTR, der nur
im Browser gespeichert wird.

**Regeln (Vorschläge)**

- **Regionen:** Vorausgewählt sind Münsterland, Ostwestfalen-Nord, Osnabrück-Stadt
  und Osnabrück-Land. Zur Wahl stehen alle Regionen mit aktuellen Terminen; bereits
  gewählte bleiben sichtbar, auch wenn dort gerade nichts stattfindet.
- **Q-TTR:** Eine Klasse passt, wenn der Wert im Bereich liegt (Grenzen
  eingeschlossen). Offene Turniere ohne passende Klasse verschwinden. Ohne
  eingetragenen Wert erscheinen alle Klassen. Serientermine sind nicht betroffen,
  ebenso Mannschaft, Doppel und Mixed: Dort gilt die Grenze oft für die Summe.
- **Klassen:** Offene Turniere erscheinen nur, wenn sie auch für Damen/Herren
  ausgeschrieben sind. Jugend- und Seniorenklassen werden nicht gezeigt, Doppel nur,
  wenn es keine Einzelklasse gibt (z. B. bei Teamturnieren).
- **Weiterführende Turniere** erscheinen nicht, nur solche mit der Turnierart „offenes
  Turnier“. Ist die Turnierart nicht lesbar, wird das Turnier gezeigt.
- **Im Zweifel zeigen:** Lassen sich Klassen oder Grenzen nicht lesen, bleibt das
  Turnier mit dem Hinweis „Klassen bitte bei click-TT prüfen“ sichtbar.
- **Wochentage:** Alle sieben sind anfangs aktiv. Offene Turniere zählen für die Tage
  ihrer passenden Klassen, ersatzweise für alle Turniertage, und stehen unter dem
  ersten passenden, noch nicht vergangenen Tag.
- **Volle ausblenden:** Anfangs aus. Betrifft Serientermine mit 0 freien Plätzen und
  Klassen, die click-TT mit „0 freie Plätze“ ausweist. Sonst zeigt die Karte
  „voll“ und die Länge der Warteliste.
- **Einschränkungen:** Ist ein Turnier nicht für ganz Deutschland offen, steht das auf
  der Karte (z. B. „nur eingeladene Spieler“).
- **Anmelden** öffnet wie bisher die Turnierseite bei click-TT, von dort geht es zur
  Anmeldung über myTischtennis.
- Vergangene Termine blendet der Browser aus. Alle Filter bleiben im Browser
  gespeichert.
- **Leere Liste:** Die Seite sagt, dass die Filter nichts übrig lassen, und bietet das
  Zurücksetzen an.
- **Stand:** Der Zeitpunkt der Daten steht immer da. Ab 24 Stunden erscheint oben eine
  deutliche Warnung.

## Wie es funktioniert

```
GitHub Actions (alle 3 Std., 6–21 Uhr)
   Abruf ──> Auslesen ──> tournaments.json ──┐
   Seite bauen ──────────────────────────────┴─> GitHub Pages ──> Browser filtert
```

1. **Abruf:** laufender Monat plus fünf weitere, je Verband einmal allgemein und einmal
   je Serie, bei offenen Turnieren auch der Vormonat (click-TT führt ein Turnier nur im
   Monat seines Beginns), dazu die Detailseiten offener Erwachsenenturniere. Derzeit sind das rund
   55 Anfragen pro Lauf, nacheinander und mit kurzer Pause. Der Serienname wird aus
   dem Jahr des abgefragten Monats gebildet.
2. **Auslesen:** reine Funktionen von HTML zu Daten. Spalten werden über ihre
   Überschrift gefunden, nicht über ihre Position.
3. **Filtern:** reine Funktionen ohne Bezug zur Oberfläche.
4. **Oberfläche:** eine HTML-Seite, helles und dunkles Farbschema, Systemschrift.

Datum und Uhrzeit bleiben deutsche Ortszeit und werden nicht in UTC umgerechnet. Die
JSON-Datei enthält keine Namen, Telefonnummern oder E-Mail-Adressen von
Ansprechpartnern; vom Meldeschluss wird nur das Datum übernommen. Suchmaschinen werden per `noindex` gebeten, die Seite auszulassen.

**Wenn etwas schiefgeht**

| Fall | Verhalten |
|---|---|
| Kalenderseite nicht erreichbar | zwei weitere Versuche, dann bricht der Lauf ab |
| Serie ergibt 404 | im laufenden Jahr Fehler, für das Folgejahr normal |
| Tabelle oder Spalte fehlt, oder insgesamt keine Termine für Damen/Herren | Lauf bricht ab |
| Einzelne Detailseite fehlt | Turnier erscheint mit Hinweis statt Klassen |

Bricht ein Lauf ab, bleibt die letzte gute Fassung online, und GitHub meldet den
Fehler nach den eigenen Benachrichtigungseinstellungen.

**60-Tage-Regel:** GitHub schaltet Zeitpläne in öffentlichen Repos nach 60 Tagen ohne
Aktivität ab. Der Lauf soll sich deshalb selbst über die GitHub-API aktiv halten. Ob das
reicht, zeigt sich erst im Betrieb; Ausweg wäre ein seltener automatischer Commit. Die
24-Stunden-Warnung macht einen Ausfall in jedem Fall sichtbar.

## Technik

- TypeScript und Node.js (aktuelle LTS-Version), `node:test` für Tests.
- Abhängigkeiten nur für HTML-Auslesen, TypeScript und das Bündeln der Seite.
- Angular, Karma und die alten Quellen entfallen. Die Historie bleibt in Git.

**Tests:** Auslesen gegen gespeicherte echte Seiten (Kontaktdaten vorher entfernt),
Filterregeln einschließlich Jahreswechsel, und die fertige Seite einmal im Browser in
Handygröße. Tests laufen bei jedem Pull Request ohne Zugriff auf click-TT.

## Reihenfolge und Risiko

1. **Zuerst prüfen, ob click-TT Abrufe von GitHub-Servern beantwortet.** Falls nicht,
   trägt Ansatz A nicht, und wir entscheiden neu, bevor mehr gebaut wird.
2. Auslesen, dann Filter, dann Oberfläche, dann Zeitplan und Veröffentlichung.

**Manuell nötig:** einmalig GitHub Pages in den Repo-Einstellungen auf „GitHub
Actions“ stellen und den Pull Request übernehmen. Der Zeitplan läuft erst auf `main`.

## Dem Umsetzenden überlassen

Bibliothek für das Auslesen, genaue Pausen und Minuten im Zeitplan, Farben und Abstände,
Aufteilung der Dateien.
