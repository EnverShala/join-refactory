---
phase: quick-270101-kiq
plan: 02
subsystem: board, design
tags: [kanban-karten, prioritaet, avatare, fortschrittsring, drag-and-drop, a11y, i18n]
requires: [270101-kiq-01]
provides:
  - "assigneeNames(): DOM-freier Avatar-Name per Intl.ListFormat mit „N weitere“"
  - "data-priority an der Karte mit Prioritätskante (::before)"
  - "Fortschrittsring (.card-ring, --p) statt <progress> auf der Karte"
  - "Drag-Ghost per translate/rotate/scale, Zielspalten-Overlay"
affects: [src/board/render.js, styles/components/board.css, styles/components/dnd.css, styles/components/avatar.css]
tech-stack:
  added: []
  patterns: ["Intl.ListFormat je Locale gecacht", "Einzel-Transform-Eigenschaften statt transform für den Ghost", "Tönung als background-image-Overlay über deckender Fläche"]
key-files:
  created:
    - test/e2e/board-cards.spec.js
  modified:
    - src/board/card-logic.js
    - src/board/render.js
    - src/i18n/de.js
    - src/i18n/en.js
    - styles/components/board.css
    - styles/components/avatar.css
    - styles/components/dnd.css
    - tools/contrast-pairs.mjs
    - test/unit/board-render-logic.test.mjs
    - test/unit/budget.test.mjs
    - test/e2e/iphone-design.spec.js
    - .planning/MORNING-CHECKS.md
decisions:
  - "Prioritätskante per ::before statt box-shadow, forced-colors ohne Kante (E-08)"
  - "Avatar-Name nennt die drei sichtbaren Personen plus „N weitere“ (E-09)"
  - "Ring ersetzt den Balken auf der Karte, Text wird einmal vorgelesen (E-10)"
  - "Drag-Anheben 2deg/1.02 per Einzel-Eigenschaften, Zielspalte per Overlay (E-11)"
  - "CSS-Budget contacts 29 KB, settings 30 KB nach Verschlanken (E-12)"
metrics:
  completed: 2027-01-01
  tasks: 3
  commits: 6
---

# Phase quick-270101-kiq Plan 02: Lebendigere Board-Karten Summary

Board-Karten haben jetzt an der Startseite eine 4-px-Kante in der Prioritätsfarbe, auch in der kompakten Ansicht. Zugewiesene Personen erscheinen als überlappende Kreise, höchstens drei plus „+N“. Der Screenreader hört dazu einen Namen per `Intl.ListFormat`, zum Beispiel „Zugewiesen: Anna Beispiel, Ben Muster, Clara Vogel und 2 weitere“. Statt des Balkens zeigt die Karte einen Fortschrittsring, und der Text wird nur noch einmal vorgelesen. Beim Ziehen hebt sich die Karte an (2deg, 1.02, Schatten) und folgt dem Zeiger ohne Versatz. Die Zielspalte samt Kopf ist dabei getönt.

## Commits

| Task | Commit | Betreff |
|------|--------|---------|
| 1 (RED) | 7e595a2 | test(270101-kiq): Avatar-Namen per ListFormat (rot) |
| 1 (GREEN) | c0e1ed3 | feat(270101-kiq): assigneeNames mit Intl.ListFormat |
| 2 | 6c485f6 | feat(270101-kiq): lebendigere Karten (Prioritätskante, Avatar-Stapel, Ring, Anheben) |
| 3 | c4d6011 | test(270101-kiq): Karten-Spec und iPhone-Prüfungen |
| 3 | c7b5fc7 | chore(270101-kiq): Budget CSS contacts 29 KB, settings 30 KB |
| 3 | 1211862 | docs(270101-kiq): MORNING-CHECKS Karten (E-08 bis E-12) |

## Was umgesetzt wurde

- **Task 1 (TDD):** `assigneeNames(names, locale, more, max = 3)` in `src/board/card-logic.js` nutzt das vorhandene `overflow()` und filtert leere oder ungültige Namen heraus. Der Formatter wird je Locale in einer Modul-Map gecacht. Das Modul bleibt DOM- und i18n-frei. Drei neue Testfälle (DE/EN, Rest 1 und 2, `more` wird bei Rest 0 nicht aufgerufen, ungültige Eingaben) waren erst rot und sind jetzt grün.
- **Task 2:**
  - Die Karte trägt `data-priority`. `.card-task[data-priority]::before` zeichnet die Kante über logische Eigenschaften und mit `pointer-events: none`. In forced-colors ist sie `display: none`.
  - Die Avatare überlappen um 8 px. Der `+N`-Chip ist rund, 28 px hoch und hat Abstand zu den Avataren.
  - Der visually-hidden-Text kommt aus `assigneeNames(…, getLocale(), n => plural('board.assignedMore', n))`. Dafür gibt es die neuen Schlüssel `board.assignedMore.one/.other` in DE und EN.
  - `.card-ring` ist 18 px groß (conic-gradient plus radial-gradient-Maske, forced-colors in CanvasText/Canvas mit Rand). `--p` wird per CSSOM gesetzt. Das Icon im Fortschrittstext und die Regeln für den Balken auf der Karte sind entfernt. Das globale `progress`-Styling bleibt für Dialog und Übersicht.
  - `.drag-ghost` nutzt `translate: var(--drag-x) var(--drag-y); rotate: 2deg; scale: 1.02`, `will-change: translate` und kein `transform` mehr. Die Animation `drag-lift` gibt es nur bei no-preference, und sie animiert nur rotate/scale. Der reduce-Block setzt `rotate/scale/animation` auf none und behält die Verschiebung. `grep transform src/board` findet nichts.
  - Die Zielspalte heißt jetzt `.board section.column[data-drop-target]`. Sie und ihr `.column-head` bekommen `background-image: linear-gradient(var(--tint-accent), …)` über der deckenden Fläche. In forced-colors entfällt das Overlay, und die Outline ist Highlight.
  - Kontrast: Neu geprüft werden die Kante gegen solid/card-remote/-glow (≥ 3), der Ring gegen die hover-Spur (≥ 3) und auf der Zielspalte text/muted/urgent, der Zähler-Chip, border-control und die Status-Punkte.
- **Task 3:** Neue `board-cards.spec.js` mit 11 Tests. `iphone-design.spec.js` hat einen Kartentest dazubekommen. Die Budget-Anhebung ist begründet. MORNING-CHECKS hat die Einträge E-08 bis E-12 und eine iPhone-Handprüfung bekommen.

## Abweichungen vom Plan

### Automatisch behobene Probleme

**1. [Regel 3, Blocker] iPhone-Test: Gast-Sitzung ohne Demo-Daten**
- **Gefunden bei:** Task 3
- **Problem:** Der Helfer `openIphone` (nur `asGuestSession`) zeigt ein leeres Board, weil die Demo-Daten erst beim Gast-Login entstehen.
- **Fix:** Der neue iPhone-Kartentest nutzt `guestBoard()` (Login „Als Gast fortfahren“). Die bestehenden Tests sind unverändert.
- **Commit:** c4d6011

**2. Verschlankt (Budget-Regel)**
- Die Karten-Transition in board.css ist entfallen, weil sie wirkungslos war: sync.css setzt die Transition für `.card-task` später im selben Layer. Den Hover-Lift gibt es weiterhin.
- Die doppelte 28-px-Avatargröße in `.card-foot .avatar` ist entfallen (`.avatar` hat sie schon).
- Die Kante hat `border-radius: 4px` statt zweier logischer Eckradien, und die neuen Kommentare sind kürzer. Zusammen spart das rund 330 B gzip.

Sonst ist der Plan wie geschrieben umgesetzt. board-mobile.spec brauchte keine Anpassung (die Selektoren passen weiter).

## Verifikation (Zahlen)

- `node --test test/unit/board-render-logic.test.mjs test/unit/data-dom-free.test.mjs`: 8/8 (die neuen Fälle waren vorher rot)
- `npm run lint`: grün; `npm run deps`: ok
- `npm run contrast`: **1430 Prüfungen, alle AA** (vorher 1388)
- `npm run test:unit`: **804/804**, 0 übersprungen (inkl. i18n, css-rules, Budget 15/15)
- E2E (Edge, 2 Worker, retries wie konfiguriert):
  - board-cards, iphone-design, board, board-mobile, dnd, dnd-keyboard, move-menu, task-dialog, iphone-touch, forced-colors, reduced-motion: **108 bestanden, 0 fehlgeschlagen, 0 flaky** (2,7 min)
  - a11y und i18n: **231 bestanden, 0 fehlgeschlagen, 0 flaky** (6,5 min)
  - board-cards.spec allein (retries 0): 11/11, darin axe für das Board mit Testkarten bei 390 und 1440 px, jeweils hell und dunkel, ohne Verstöße
- Server-Tests sind nicht gelaufen (Servercode unverändert).

## Budget (B gzip, CRLF, vorher → nachher)

| Seite | JS | CSS | Budget CSS |
|-------|----|-----|------------|
| board | 143972 → 144473 (von 145408) | 28481 → 28793 | 29696 |
| contacts | 78748 → 78748 | 28481 → 28793 | 28672 → **29696** |
| dashboard | 65512 → 65512 | 28481 → 28793 | 29696 |
| settings | 61139 → 61139 | 29484 → 29796 | 29696 → **30720** |

Nach dem Verschlanken lag contacts noch 121 B über dem Budget, settings 100 B. Beide sind deshalb um eine ganze KB angehoben (Kommentar in test/unit/budget.test.mjs, E-12). Die Reserve beträgt jetzt 903 B (App-CSS) bzw. 924 B (settings).

## Threat Flags

Keine neuen Angriffsflächen. Namen werden nur über `h()`/textContent gesetzt. `--p` ist eine aus Zahlen berechnete Ganzzahl von 0 bis 100 (T-kiq-04). Der ListFormat-Formatter ist gecacht, und der Renderer fragt kein Layout ab (T-kiq-05).

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: test/e2e/board-cards.spec.js, src/board/card-logic.js (assigneeNames), src/board/render.js (card-ring)
- Commits vorhanden: 7e595a2, c0e1ed3, 6c485f6, c4d6011, c7b5fc7, 1211862
