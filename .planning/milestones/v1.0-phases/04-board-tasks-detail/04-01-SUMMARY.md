---
phase: 04-board-tasks-detail
plan: 01
subsystem: board-logic
tags: [due-date, delete-queue, default-labels, unit-tests]
requires: []
provides: [dueStatus, daysUntil, subtaskProgress, avatarOverflow, labelOverflow, createDeleteQueue, ensureDefaultLabels]
affects: [04-02, 04-03, 04-04]
tech-stack:
  added: []
  patterns: [DOM-freie Module, injiziertes now, Single-Pending Deferred Delete]
key-files:
  created: [src/board/due.js, src/board/card-logic.js, src/task/delete-queue.js, src/app/default-labels.js, test/unit/due.test.mjs, test/unit/board-render-logic.test.mjs, test/unit/delete-queue.test.mjs, test/unit/default-labels.test.mjs]
  modified: []
key-decisions:
  - "Erledigt-Spalte liefert dueStatus 'later' statt overdue"
  - "Standard-Labels nutzen die ersten LABEL_COLORS aus dem Schema, meta labelsSeeded verhindert Doppel-Seed"
requirements-completed: [BRD-02, BRD-03, TSK-01, TSK-05]
duration: 10min
completed: 2026-12-23
---

# Phase 4 Plan 01: Kernlogik Summary

Vier DOM-freie, getestete Module: Fälligkeit (lokale Tagesgrenze, DST-sicher), Karten-Ableitungen, Deferred-Delete-Queue mit Undo und idempotenter Standard-Label-Seed.

## Deviations from Plan

None - Plan wie geschrieben ausgeführt. `src/board` und `src/task` mussten neu angelegt werden.

## Verification

`npm test` (lint, contrast, deps, 303 Unit-Tests, 244 E2E) grün. Commits: 36b946a, 372c493.

## Self-Check: PASSED
