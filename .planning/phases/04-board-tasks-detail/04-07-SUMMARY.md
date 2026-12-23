---
phase: 04-board-tasks-detail
plan: 07
subsystem: board-archive
tags: [archive, a11y, e2e]
requires: [04-06]
provides: [archive-logic, archive-dialog, a11y-gates-phase4]
key-files:
  created: [src/task/archive-logic.js, src/task/archive.js, test/unit/archive.test.mjs, test/e2e/archive.spec.js]
  modified: [src/pages/board.js, board.html, styles/components/task-dialog.css, src/i18n/de.js, src/i18n/en.js, test/e2e/a11y.spec.js, test/e2e/network.spec.js]
requirements-completed: [TSK-06, TSK-07, BRD-09]
duration: Nachtlauf
completed: 2026-12-23
---

# Phase 4 Plan 07: Archiv und Abschluss-Gates Summary

Archiv mit DOM-freier Logik (archive/restore ans Spaltenende, Massen-Archivieren mit Konfliktzählung), eigenem Dialog unter /board?archive=1 und Undo-Toasts; a11y-Matrix (Hell/Dunkel, DE/EN, 320/1280 px) für Board, Task-Dialog und Archiv sowie Netzwerk-Gate.

## Tasks
1. Archiv-Logik und Dialog: Commit "feat(04-07): Archiv-Logik und Archiv-Dialog" (4 Unit-Tests grün).
2. E2E Archiv plus a11y-/Netzwerk-Gates: archive.spec.js (3), a11y-Matrix (48 Fälle), network-Test.
3. Checkpoint human-verify: nicht blockierend; Schritte stehen in .planning/MORNING-CHECKS.md.

## Deviations
- [Rule 1 - Bug] Task-Dialog (anlegen) bei 1280 px: Prioritäts-Karten ragten in die Fälligkeits-Spalte (axe target-size/target-offset). Fix: `.prio-group` als auto-fit-Grid, Radios/Checkboxen in Choice-Karten 24 px.
- Das Spaltenmenü-Item `archive-done` und die i18n-Basisschlüssel existierten bereits (04-04/05); nur drei Schlüssel ergänzt (archive.restoreBtn, archive.deleteAria, archive.date).
- Lightbox-Zustand und "Dirty-Hinweis" wurden nicht in die a11y-Matrix aufgenommen (Board, Anlegen, Detail, Archiv gefüllt/leer-Zustand per Demo-Daten); Lightbox/Dirty bleiben bei der manuellen Abnahme.

## Known Stubs
Keine.

## Offen
Menschliche Abnahme (siehe MORNING-CHECKS). Hinweis: auth.spec.js WR-05 wackelt gelegentlich unter Last.

## Self-Check: PASSED
