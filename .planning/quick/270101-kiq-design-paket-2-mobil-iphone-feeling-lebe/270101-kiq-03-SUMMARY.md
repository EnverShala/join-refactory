---
phase: quick-270101-kiq
plan: 03
subsystem: dashboard, board, design
tags: [begruessung, faelligkeit, skeleton, cls, a11y, i18n, reduced-motion, forced-colors]
requires: [270101-kiq-02]
provides:
  - "greetingKey(date, named) mit Plain-Variante ohne Namen"
  - "computeStats().dueToday (offen, nicht archiviert, heute fällig)"
  - "Untertitel der Übersicht in zwei Sätzen mit [data-due-today]"
  - "CSS-Lade-Platzhalter an .board/.stats[aria-busy=\"true\"]:empty"
affects: [src/pages/dashboard.js, styles/components/stats.css, styles/components/board.css, styles/10-tokens.css]
tech-stack:
  added: []
  patterns: ["Skeleton rein per CSS am aria-busy-Container (:empty), ohne JS und ohne Verzögerung", "Container Query auf Pseudo-Elemente des Containers selbst", "Ladezustand im E2E über Zurückhalten von palette.js (nach dem Guard, vor onReady)"]
key-files:
  created:
    - test/e2e/skeleton.spec.js
  modified:
    - src/app/dashboard-stats.js
    - src/pages/dashboard.js
    - src/i18n/de.js
    - src/i18n/en.js
    - styles/10-tokens.css
    - styles/components/stats.css
    - styles/components/board.css
    - test/unit/dashboard-stats.test.mjs
    - test/e2e/dashboard.spec.js
    - test/e2e/iphone-design.spec.js
    - .planning/MORNING-CHECKS.md
decisions:
  - "Gast behält „Gast“ in der Begrüßung, ohne Namen nur bei leerem Kontonamen (E-13)"
  - "Fälligkeitssatz zählt nur offene, aktive, heute fällige Aufgaben; Untertitel in zwei Sätzen (E-14)"
  - "Skeleton rein in CSS an aria-busy, data-loading-Timer entfernt, Platz für Sprungleiste und Begrüßungszeilen reserviert (E-15)"
  - "Der restliche CLS auf der Übersicht kommt von der Export-Erinnerung, die erst das JS bestimmt (E-16)"
  - "E2E hält palette.js statt des Seitenmoduls zurück, weil der Guard den body bis dahin verbirgt (E-17)"
  - "Keine Budget-Anhebung; die dashboard-JS-Reserve beträgt nur 15 B (E-18)"
metrics:
  completed: 2027-01-01
  tasks: 3
  commits: 6
---

# Phase quick-270101-kiq Plan 03: Begrüßung mit Fälligkeitssatz und Lade-Platzhalter – Zusammenfassung

Die Übersicht begrüßt weiter nach Tageszeit. Neu ist eine Variante ohne Namen für leere Kontonamen. Darunter stehen jetzt zwei Sätze, zum Beispiel „12 offene Aufgaben. 2 Aufgaben sind heute fällig.“ oder „… Heute ist nichts fällig.“, auf Deutsch und Englisch mit `Intl.PluralRules`.

Board und Übersicht zeigen beim langsamen ersten Laden Platzhalter in reinem CSS am vorhandenen `aria-busy="true"`-Container. Sie pulsieren nur ohne „Bewegung reduzieren“ und sind in forced-colors gestrichelt umrandet. Der CLS unter 4-facher CPU-Drosselung liegt bei 390×844 und 1440×900 unter 0,1.

## Commits

| Task | Commit | Betreff |
|------|--------|---------|
| 1 (RED) | 11f52f7 | test(270101-kiq): Begrüßung ohne Namen und heute fällig (rot) |
| 1 (GREEN) | 85aa431 | feat(270101-kiq): greetingKey ohne Namen, dueToday |
| 2 | ebea9d3 | feat(270101-kiq): Begrüßung ohne Namen und Satz zu heute fälligen Aufgaben |
| 2 | d334e2f | feat(270101-kiq): Lade-Platzhalter für Board und Übersicht |
| 3 | 9773e4c | test(270101-kiq): Übersicht und Lade-Platzhalter |
| 3 | 38e9c17 | docs(270101-kiq): MORNING-CHECKS Übersicht und Skeletons (E-13 bis E-18) |

Einen Budget-Commit gab es nicht, weil keine Anhebung nötig war.

## Was umgesetzt wurde

- **Task 1 (TDD):**
  - `greetingKey(date, named = true)` hängt bei `named === false` das Suffix `Plain` an, es bleibt ein Ausdruck ohne zweite Tabelle.
  - `computeStats` liefert `dueToday`, gezählt wie `overdue`: nur offene, nicht archivierte Aufgaben.
  - Drei neue Testfälle: die Grenzen der Plain-Variante, die Filterung und die Tagesgrenzen 23:59/00:00 sowie 0 ohne Aufgaben. Sie waren zuerst rot (3 fehlgeschlagen) und sind jetzt grün.
- **Task 2:**
  - Neue i18n-Schlüssel in DE und EN: `greeting.*Plain`, `dashboard.dueToday.one/.other` und `dashboard.dueTodayNone`. `dashboard.subtitle.*` endet jetzt mit einem Punkt.
  - dashboard.js setzt die Begrüßung mit bzw. ohne `{name}` und den Untertitel per `replaceChildren` mit `span[data-due-today]`. Das Ergebnis `s` aus `buildTiles` wird dafür wiederverwendet. Der `data-loading`-Timer ist entfernt.
  - CSS:
    - `--dur-skeleton` (1200 ms, bei reduce 0 s).
    - `.stats[aria-busy="true"]:empty` mit `::before` (Next-Up) und `::after` (KPI-Paar, Fortschritt, Spaltenkarten als Gradient-Streifen). Die Höhen stammen aus einer Messung mit Demo-Daten, Container-Stufen 480/720 px.
    - `.board[aria-busy="true"]:empty::before/::after` als zwei Spaltenplatzhalter (600 px bzw. ab 1200 px die echte Spaltenhöhe). Mobil kommen 52 px oben für die Sprungleiste hinzu.
    - `#greeting:empty` und `.dashboard-subtitle:empty` reservieren je `1lh`.
    - Pulsieren nur bei `prefers-reduced-motion: no-preference`. forced-colors: `background: none` und `1px dashed CanvasText`.
    - Die `data-loading`-Regel ist entfernt. Es gibt keinen neuen Farb-Token, nur `--hover` und `--surface-col`.
- **Task 3:**
  - dashboard.spec hat 4 neue Tests (0/1/3 heute fällig, archivierte und erledigte zählen nicht, zwei Sätze, EN nach Neuladen).
  - Neue skeleton.spec mit 18 Tests: je Seite sichtbar und verschwunden, reduced motion, forced-colors, axe hell und dunkel im Ladezustand sowie CLS bei 390×844 und 1440×900 unter 4-facher Drosselung.
  - iphone-design.spec hat einen Übersichtstest auf WebKit/iPhone 15 dazubekommen.
  - MORNING-CHECKS hat die Einträge E-13 bis E-18 und eine Handprüfung auf dem iPhone bekommen.

## Abweichungen vom Plan

### Automatisch behobene Probleme

**1. [Regel 3, Blocker] Ladezustand nicht über das Seitenmodul herstellbar**
- **Gefunden bei:** Task 2 (Messung)
- **Problem:** Solange `src/pages/board.js` bzw. `dashboard.js` aussteht, bleibt `html[data-guard]` gesetzt, und `body` ist `visibility: hidden`. Der Platzhalter wäre in diesem Zustand nie sichtbar, und axe prüfte eine unsichtbare Seite.
- **Fix:** Die Tests halten `src/app/palette.js` zurück. bootPage lädt das Modul nach dem Entfernen des Guards und vor `onReady`, das entspricht genau dem sichtbaren Ladefenster. Mehr dazu in E-17.
- **Commit:** 9773e4c

**2. [Regel 1, Bug] Layout-Sprung durch leere Begrüßung und leeren Untertitel**
- **Gefunden bei:** Task 2 (Messung mit Platzhalter)
- **Problem:** Das leere h1 und der leere Untertitel hatten die Höhe 0. Beim Rendern schoben sie die Übersicht samt Platzhalter nach unten.
- **Fix:** `#greeting:empty` und `.dashboard-subtitle:empty` bekommen `min-block-size: 1lh`.
- **Commit:** d334e2f

**3. Verschlankt (Budget-Regel)**
- Nach der Begrüßung lag das dashboard-JS 67 B über dem Budget. Der Timer wurde entfernt und drei Kommentare gekürzt (dashboard.js, dashboard-stats.js). Danach lag es 15 B unter dem Budget.
- Ein Versuch, die Zählung per Helfer zusammenzufassen, machte die Datei größer (+18 B) und wurde verworfen.
- Die Kommentare der neuen CSS-Regeln sind gekürzt, rund 100 B.

### Hinweise

- Die Variante ohne Namen ist nur per Unit-Test belegt. Über die Oberfläche lässt sich kein Konto mit leerem Namen anlegen.
- Eine Reservierung oberhalb des Boards für die Sprungleiste war nötig, gelöst als `margin-block-start: 52px` am leeren Board bis 640 px. Danach lag der CLS des Boards bei 390 px bei 0,001.
- Der restliche Sprung auf der Übersicht kommt von der Export-Erinnerung (E-16). Er bleibt bei 390 und 1440 deutlich unter 0,1.

## Verifikation (Zahlen)

- `node --test test/unit/dashboard-stats.test.mjs test/unit/due.test.mjs test/unit/data-dom-free.test.mjs`: 21/21 (die neuen Fälle waren vorher rot: 12 bestanden, 3 fehlgeschlagen)
- `npm run lint`: grün; `npm run deps`: ok
- `npm run contrast`: **1430 Prüfungen, alle AA**
- `npm run test:unit`: **807/807**, 0 übersprungen (inkl. i18n, css-rules, ui-modules, Budget)
- E2E (Edge, 2 Worker, retries wie konfiguriert, failOnFlakyTests aktiv):
  - dashboard, skeleton, iphone-design (WebKit, iPhone 15), board, board-mobile, cls, empty-states: **80 bestanden, 0 fehlgeschlagen, 0 flaky** (2,2 min)
  - a11y und i18n: **231 bestanden, 0 fehlgeschlagen, 0 flaky** (6,7 min)
  - Zusätzlich reduced-motion, forced-colors, reflow-320 und skeleton: **32 bestanden** (44 s)
  - Vorlauf dashboard, skeleton und iphone-design mit retries 0: 48/48
- CLS unter 4-facher CPU-Drosselung (Messung, vorher → nachher):
  - /board: 390×844 0,093 → 0,001; 1440×900 0,012 → 0
  - /dashboard: 390×844 0,121 → 0,076; 768×900 0,157 → 0,098; 1024×800 0,106 → 0,068; 1440×900 0,072 → 0,046
- Die Server-Tests sind nicht gelaufen (Servercode unverändert).

## Budget (B gzip, CRLF, vorher → nachher, keine Anhebung)

| Seite | JS | CSS | Budget JS / CSS |
|-------|----|-----|-----------------|
| dashboard | 65512 → 65521 | 28793 → 29395 | 65536 / 29696 |
| board | 144473 → 144473 | 28793 → 29395 | 145408 / 29696 |
| contacts | 78748 → 78748 | 28793 → 29395 | 78848 / 29696 |
| settings | 61139 → 61139 | 29796 → 30398 | 61440 / 30720 |

Die dashboard-JS-Reserve beträgt nur noch 15 B. Die nächste Änderung daran braucht voraussichtlich eine Anhebung.

## Threat Flags

Keine neuen Angriffsflächen. Begrüßung und Untertitel werden nur über `textContent`/`h()` gesetzt (T-kiq-07). Der Platzhalter ist eine reine CSS-Fläche ohne Daten (T-kiq-08).

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: test/e2e/skeleton.spec.js, src/app/dashboard-stats.js (dueToday), styles/components/stats.css und board.css (aria-busy)
- Commits vorhanden: 11f52f7, 85aa431, ebea9d3, d334e2f, 9773e4c, 38e9c17
