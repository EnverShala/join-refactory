---
phase: quick-261231-l5w
verified: 2026-12-31T00:00:00Z
status: human_needed
score: 22/23 must-haves verified, 1 uncertain
overrides_applied: 0
human_verification:
  - test: "Entscheidung: Next-Up-Einträge und Karten zeigen bei heute/bald fälligen Aufgaben das Wort 'Heute' bzw. 'Bald' statt des Datums"
    expected: "So lassen (bisheriges Kartenverhalten, in Plan 01 so vorgegeben) oder auf Datum (ggf. Wort plus Datum) ändern"
    why_human: "Idee 4 und das must_have verlangen 'Priorität und Datum'; die Umsetzung weicht für heute/in 1-2 Tagen ab und ist in MORNING-CHECKS nicht als Entscheidung geführt"
  - test: "iPhone: Übersicht in Hell und Dunkel, mit und ohne Export-Erinnerung"
    expected: "2x2-Raster, möglichst ohne Scrollen bis zur vierten Spaltenkarte (Safari-Leisten verkleinern die Höhe)"
    why_human: "Echte sichtbare Höhe und Safe-Area nur am Gerät"
  - test: "iPhone: Board wischen, Sprungleiste antippen und selbst seitlich wischen"
    expected: "Markierung folgt, Sprung trifft den Snap-Punkt, Seite springt nicht vertikal"
    why_human: "Momentum-Scrolling, scroll-snap und IntersectionObserver in iOS Safari"
  - test: "iPhone: beim Scrollen den Bereich um den schwebenden Header ansehen (Hell und Dunkel)"
    expected: "Nichts läuft sichtbar durch die Lücke darüber, der Eindruck ist ruhig"
    why_human: "Ruhe ist ein visuelles Urteil; backdrop-filter und Safe-Area in Safari"
  - test: "iPhone: kompakte Ansicht und Puls beim Erledigen (Menü, Drag), auch im Servermodus und mit 'Bewegung reduzieren'"
    expected: "Kurzer, dezenter Puls, der nicht abbricht; bei reduzierter Bewegung keiner"
    why_human: "Animationsgefühl; im Servermodus wurde das Überleben des Pulses nicht geprüft"
  - test: "iPhone: Leerzustände (leere Spalte, Suche ohne Treffer, leere Übersicht, leeres Next-Up)"
    expected: "Illustration im Join-Stil, Handlung funktioniert"
    why_human: "Gestaltungsurteil"
  - test: "VoiceOver: Spaltenkarten, überfällige Daten, Fortschrittsbalken, Sprungleiste"
    expected: "'4 Aufgaben in To do', 'überfällig', '2 von 12 erledigt', aktive Spalte als aktuell"
    why_human: "Screenreader-Ausgabe"
---

# Quick 261231-l5w: Design-Paket Mobil, Verifikationsbericht

**Ziel:** 10 Design-Ideen für Mobil (ca. 390-430 px) plus Rahmenbedingungen.
**Status:** human_needed. Keine Blocker gefunden.
**Re-Verifikation:** nein, Erstprüfung.

## Die 10 Ideen

| # | Idee | Status | Beleg im Code |
|---|------|--------|---------------|
| 1 | Keine doppelten Zahlen | VERIFIED | `tile()` in `src/pages/dashboard.js`: Zahl und Kurzlabel sichtbar (`aria-hidden`), ganzer Satz verborgen (`dashboard.columnSr.*`) |
| 2 | 2x2-Raster, Next-Up volle Breite, Container Queries | VERIFIED | `styles/components/stats.css`; eigener Screenshot 390x844 (Dunkel und Hell, mit Export-Erinnerung): alles über der Bottom-Navigation |
| 3 | Fortschrittsbalken | VERIFIED | `<progress aria-labelledby>`, `computeStats().progress`, Kontrastpaar accent/hover in `tools/contrast-pairs.mjs`; ohne Erledigt-Spalte Gesamtzahl plus Hinweis |
| 4 | Als Nächstes fällig | UNCERTAIN | `nextUp()` filtert erledigt/archiviert, maximal 3, Deep-Link `/board?task=ID`, Leerzustand. Bei heute/bald steht aber "Heute"/"Bald" statt des Datums |
| 5 | Sprungleiste | VERIFIED | `src/board/column-jump.js`, `nav.column-jump` in `board.html`, `jump?.sync()` am Ende von `applyFilter()`; nur bis 640 px, `aria-current`, "Spalte hinzufügen" |
| 6 | Kompakte Ansicht | VERIFIED | Bestehende Dichte-Einstellung (`join.density`, `theme-init.js`, `prefs.js`, `settings.html`), neu `.card-progress` und `.card-labels` ausgeblendet |
| 7 | Überfällig | VERIFIED | `src/board/due-badge.js` in Dashboard und `render.js`; Warnfarbe, Icon, sr-Text; `done` verhindert "überfällig" |
| 8 | Ruhiger Header | VERIFIED (Eindruck: Mensch) | `.app::before` in `shell.css`, Blur 24 px, Fallbacks für forced-colors und reduced-transparency |
| 9 | Leerzustände | VERIFIED | 4 Symbole `illu-*` im Sprite, verwendet in `render.js`, `board/controller.js`, `contacts/controller.js`, `dashboard.js`, jeweils mit Handlung |
| 10 | Erfolgsmoment | VERIFIED | `data-celebrate` in `move.js`, Keyframes nur bei `no-preference`, Ansage unverändert; eigene Messung statisch: Puls läuft nach 400 ms noch, Knoten bleibt im DOM |

## must_haves der Pläne

| Plan | Ergebnis |
|------|----------|
| 01 (6 Wahrheiten) | 5 VERIFIED, 1 UNCERTAIN (Datum bei heute/bald, siehe Idee 4) |
| 02 (7 Wahrheiten) | 7 VERIFIED (dieselbe Heute/Bald-Darstellung gilt auch auf Karten) |
| 03 (5 Wahrheiten) | 5 VERIFIED |
| 04 (5 Wahrheiten) | 5 VERIFIED; die E2E-Ergebnisse stammen aus der Abnahme und wurden nicht erneut ausgeführt |

Alle in den Plänen genannten Artefakte existieren, sind substanziell und verdrahtet. Die Schlüsselverbindungen (nextUp, dueBadge, jump.sync, reset-filter, contact-new, Deep-Link) sind im Code vorhanden.

## Eigene Prüfläufe

| Prüfung | Ergebnis |
|---------|----------|
| `npm run lint` | grün |
| `npm run test:unit` (inkl. i18n-Gleichheit und Budgets) | 801/801, 0 übersprungen |
| `npm run contrast` | 828 Prüfungen, alle AA |
| Stichprobe mit Playwright/Edge, 390x844, statisch, Gast | Screenshots Übersicht und Board in beiden Themes, Puls geprüft. Die Konsole meldete je Theme einen 404 (Ressource nicht ermittelt) |

Die statische E2E-Suite (689) und die Server-E2E (371) wurden nicht wiederholt.

## Rahmenbedingungen

| Bedingung | Status | Beleg |
|-----------|--------|-------|
| `playwright.config.js`, `package.json` unverändert (`retries: 1`, `failOnFlakyTests: true`) | erfüllt | leerer Diff gegen 6af3e6c |
| Keine gelockerten Erwartungen | erfüllt | Die Diffs in `dashboard.spec.js` und `sync.spec.js` folgen den entfallenen Kacheln (gleiche Werte an neuer Stelle). `filter.spec.js` prüft denselben exakten Text enger adressiert. Symbolzahl 47 auf 51. `dashboard.column` aus der i18n-Ausnahmeliste entfernt (strenger) |
| Budgets | erfüllt | board JS 138 auf 142 KB, App-CSS 27 auf 29 KB, mit Messwerten im Test und in MORNING-CHECKS |
| i18n DE/EN, keine Abhängigkeiten | erfüllt | Unit-Test grün, `package.json` unverändert |
| Nicht gepusht | erfüllt | `main...origin/main [ahead 25]` |

## Hinweise (nicht blockierend)

| Stufe | Befund |
|-------|--------|
| WARNING | Heute/Bald statt Datum (siehe oben). |
| INFO | Name der Spaltenkacheln: sichtbar "4 / To do", Name "4 Aufgaben in To do, ...". Der Spaltenname ist enthalten, die Zeichenfolge "4 To do" aber nicht zusammenhängend (2.5.3 streng gelesen). So im Auftrag gewünscht; der Code-Kommentar in `dashboard.js` formuliert das etwas zu absolut. |
| INFO | Die leere Kontaktliste ist über die Oberfläche praktisch nicht erreichbar (der eigene Gast-Kontakt bleibt); der Test leert IndexedDB direkt. |
| INFO | Die Übersicht hat die Kacheln "gesamt", "erledigt" und "nächste Frist" nicht mehr (E-01, zur Bestätigung in MORNING-CHECKS). |
| INFO | Die vier SUMMARY-Dateien sind noch nicht committet. |
| INFO | Docker bei der Prüfung: `join-db-1` läuft seit 5 Tagen, `join-db-test-1` ist gestoppt, laut Anzeige erst seit wenigen Minuten. Die Verifikation hat keinen Container gestartet; falls kein anderer Lauf aktiv war, kurz ansehen. |

## Menschliche Prüfung

Siehe `human_verification` in der Frontmatter: eine Entscheidung (Heute/Bald) und sechs Prüfungen am iPhone bzw. mit VoiceOver.

---

_Verifier: Claude (gsd-verifier)_

## Nachtrag Orchestrator (2026-12-31)

- Offener Punkt Idee 4 behoben in 1bb52b3: „Als Nächstes fällig“ zeigt bei heute/bald fälligen Aufgaben Wort und Datum (`dueBadge(..., { withDate: true })`); E2E-Aussage ergänzt (rot → grün), dashboard- und board-mobile-Specs 41/41, `npm run test:fast` grün. Karten behalten das Wort (E-11 in MORNING-CHECKS).
- Konsolen-404 im statischen Modus: `GET /api/auth/config` = gewollte Servermodus-Erkennung (Phase 10), kein Fehler.
- Docker: `join-db-test-1` wurde von der Abnahme (Plan 04) gestartet und wieder gestoppt; Zustand wie vorher.
