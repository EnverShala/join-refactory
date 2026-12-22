---
phase: 04-board-tasks-detail
plan: 04
subsystem: board-ui
tags: [board, kanban, quick-add, density, css]
requires: [04-01, 04-02]
provides: [initBoard, renderColumn, renderCard, board:open-task]
affects: [04-05, 04-06, 04-07]
key-files:
  created: [src/board/render.js, src/board/controller.js, src/pages/board.js, styles/components/board.css, test/e2e/board.spec.js]
  modified: [board.html, styles/index.css, tools/contrast-pairs.mjs, src/i18n/de.js, src/i18n/en.js]
requirements-completed: [BRD-01, BRD-02, BRD-03, BRD-07, BRD-08, BRD-09]
completed: 2026-12-23
---

# Phase 4 Plan 04: Board-Seite Summary

Board mit vier Spalten, Karten (Labels, Priorität, Fälligkeit, Fortschritt, Avatare), Leerzuständen, Quick-Add und Dichte-Umschalter; DOM `ul.cards[data-column-id] > li[data-task-id][data-version]` stabil.

## Ergebnis
- Controller liefert `{rerender, deleteQueue, focusCardOrFallback, reload}`; Klick auf Kartenlink löst `board:open-task` aus (für 04-05). `window.joinBoard` hält die API.
- Standard-Labels werden vor `initBoard` angelegt; Dichte in `join.density`; Delete-Queue wird bei `pagehide`/`visibilitychange` festgeschrieben.
- Kontrastpaare für Badges auf Tint, Karte und Muted auf `solid` ergänzt; `npm test` grün (312 Unit, 250 E2E).

## Deviations from Plan
- [Rule 3] Sidebar-Eintrag "Aufgabe hinzufügen" in board.html entfernt: `shell-markup.test` verlangt identische Sidebars; Eintrag folgt gesammelt in 04-05.
- [Rule 1] Fortschrittsbalken-Kontrast (grad-a gegen solid 2,51:1): statt Paar nun 1px `--border-control`-Rand am Track.
- Re-Render bei Task-Änderung rendert alle Spalten (nicht nur die betroffene), da das Event keine Spalte trägt; Fokus wird wiederhergestellt.
- Neue i18n-Keys: board.assigned, board.columnMenu, board.moreLabels, board.subtasks, quick.created.

## Known Stubs
Keine. Karten-Link öffnet bis 04-05 nur das Event (kein Dialog).

## Self-Check: PASSED
