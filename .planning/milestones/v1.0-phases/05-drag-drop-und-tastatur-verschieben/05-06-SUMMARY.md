---
phase: 05-drag-drop-und-tastatur-verschieben
plan: 06
subsystem: board
tags: [move-menu, a11y, wcag-2.5.7, popover]
requires: [05-03, 05-05]
provides:
  - "initMoveMenu in src/board/move-menu.js (ein Popover für Karte und Dialog)"
  - "⋯-Knopf .card-menu-btn je Karte, Fokus-Erhalt im Controller"
  - "Dialog-Button 'Verschieben nach …'"
affects: [05-07]
key-files:
  created: [src/board/move-menu.js, test/e2e/move-menu.spec.js]
  modified: [src/board/render.js, src/board/controller.js, src/pages/board.js, src/task/dialog.js]
decisions:
  - "Menü wird je nach Kontext in body oder den modalen Dialog verschoben (kein inert-Konflikt); Spaltenwahl legt ans Spaltenende."
metrics:
  tasks: 2
  completed: 2026-12-23
---

# Phase 5 Plan 06: Verschieben-Menü Summary

Drag-Alternative ohne Ziehgeste (BRD-06): Popover-Menü mit Spalten, Nach oben/unten, aria-disabled für aktuelle Spalte und Ränder, Pfeiltasten/Home/End/Esc, Nutzung von `mover.applyMove` (Undo, Rollback, Ansagen). Im Dialog bleibt dieser offen und zeigt die neue Spalte.

## Commits
- Task 1: move-menu.js, ⋯-Knopf, Controller-Fokus, board.js
- Task 2: Dialog-Button, move-menu.spec.js (10 Tests)

## Verifikation
Lint grün, `npm test` 339 passed.

## Deviations from Plan
None - plan executed exactly as written. (⋯-Knopf-CSS existierte bereits aus früherem Plan.)

## Known Stubs
Keine.

## Self-Check: PASSED
