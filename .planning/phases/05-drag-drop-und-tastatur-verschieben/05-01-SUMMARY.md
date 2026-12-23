---
phase: 05-drag-drop-und-tastatur-verschieben
plan: 01
subsystem: board
tags: [drag-drop, a11y, i18n, announcer]
requires: []
provides:
  - "src/board/move-logic.js: reine Verschiebelogik (DOM-frei, getestet)"
  - "announceDebounced (150 ms) plus sofortiges announce"
  - "24 move.*-Schlüssel DE/EN"
  - "Icons grip-vertical, arrow-up, arrow-down, move-right"
  - "#drag-help im Board-Markup"
affects: [05-03, 05-04, 05-05, 05-06]
tech-stack:
  added: []
  patterns: ["reine Logik ohne DOM, node:test", "Trailing-Debounce für Live-Region"]
key-files:
  created: [src/board/move-logic.js, test/unit/move-logic.test.mjs]
  modified: [src/ui/announcer.js, src/i18n/de.js, src/i18n/en.js, public/icons/icons.svg, board.html, test/unit/svg-safety.test.mjs]
key-decisions:
  - "neighborIds liefert höchstens afterId oder beforeId, da repo.moveTask beide zusammen ablehnt"
  - "stepPosition arbeitet mit Spaltenindex (col), count ohne die bewegte Karte"
  - "Gleichstand beim X-Abstand in computeTarget fällt auf die linke Spalte"
requirements-completed: [BRD-04, BRD-05, BRD-06]
duration: 20min
completed: 2026-12-23
---

# Phase 5 Plan 01: Verschiebe-Fundament Summary

Getestete, DOM-freie Verschiebelogik (8 Funktionen) plus entprellte Live-Region-Ansagen, 24 DE/EN-Texte, 4 Lucide-Icons und die Bedienhilfe `#drag-help`.

## Tasks

1. move-logic.js mit 13 node:test-Tests (RED 217bc1f, GREEN 8953e28)
2. announceDebounced, move.*-Texte, Icons, #drag-help (b3f38e0)

## Deviations from Plan

**[Rule 3 - Blocking] svg-safety.test.mjs angepasst**
- Der Test erwartete exakt 35 Symbole; durch die 4 geplanten Icons nun 39 und die Namensliste erweitert.
- Commit: b3f38e0

Icons wurden per curl aus dem offiziellen Lucide-Repo geholt; der Stroke-Wert (1.8) folgt dem bestehenden Sprite.

## Verification

`npm run test:fast` (332 Tests), `npm run lint` und `npm test` (299 E2E) grün.

## Known Stubs

Keine.

## Self-Check: PASSED
