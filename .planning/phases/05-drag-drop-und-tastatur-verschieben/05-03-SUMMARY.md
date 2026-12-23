---
phase: 05-drag-drop-und-tastatur-verschieben
plan: 03
subsystem: board
tags: [move, view-transition, undo, rollback, a11y]
requires: [05-01, 05-02]
provides:
  - "createMover/canAnimate in src/board/move.js (einziger Schreibpfad moveTask)"
  - "Re-Render-Sperre im Controller (shouldDefer, Dirty-Flag)"
  - "E2E-Helfer guestBoard, cardOrder, columnIds"
affects: [05-04, 05-05, 05-06]
key-files:
  created: [src/board/move.js, test/e2e/move-service.spec.js]
  modified: [src/board/controller.js, src/board/render.js, test/e2e/helpers.js]
decisions:
  - "Eigene Move-Events (remote false, op move) werden während des Writes ohne Dirty-Flag verworfen; alles andere setzt Dirty und löst genau einen Nachlauf-Render aus."
metrics:
  tasks: 2
  completed: 2026-12-23
---

# Phase 5 Plan 03: Verschiebe-Service Summary

Gemeinsamer `applyMove` (optimistisch, View Transition nur ohne reduced motion, Rollback mit Fehler-Toast, Undo-Toast bei Spaltenwechsel, Ansagen, Fokus) plus Re-Render-Sperre im Controller und Karten-Markup (draggable=false, drag-help, Grip-Icon).

## Commits
- 3895714 move.js
- 65bd2ac Controller, Render, Helfer, move-service.spec.js

## Verifikation
Lint grün, 8 neue E2E-Tests plus board/task-dialog grün, `npm test` 307 passed.

## Deviations from Plan
None - plan executed exactly as written.

## Known Stubs
Keine. `.card-menu-btn` fokussiert `applyMove` mit focus 'menu' erst, wenn Plan 06 den Button rendert (Fallback auf den Link ist implementiert).

## Self-Check: PASSED
