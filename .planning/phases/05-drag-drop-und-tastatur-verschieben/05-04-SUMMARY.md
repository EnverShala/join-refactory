---
phase: 05-drag-drop-und-tastatur-verschieben
plan: 04
subsystem: board
tags: [keyboard, a11y, announcer, wcag-2.5.7]
requires: [05-03]
provides:
  - "initKeyboardMove in src/board/keyboard-move.js (Greifen, Bewegen, Ablegen, Abbrechen)"
  - "test/e2e/dnd-keyboard.spec.js (10 Tests)"
affects: [05-05, 05-06, 05-07]
key-files:
  created: [src/board/keyboard-move.js, test/e2e/dnd-keyboard.spec.js]
  modified: [src/pages/board.js]
decisions:
  - "Pfeiltasten bewegen nur das DOM (placeCard); geschrieben wird einmalig bei Ablage über applyMove."
  - "Tab und Fokusverlust legen mit focus 'keep' ab, Leertaste/Enter mit focus 'link'."
metrics:
  tasks: 2
  completed: 2026-12-23
---

# Phase 5 Plan 04: Tastatur-Verschieben Summary

Tastatur-Greifen auf dem Karten-Link (Leertaste), Bewegen per Pfeile/Home/End (nur DOM, Fokus bleibt auf dem Link), Ablegen per Leertaste/Enter/Tab/Fokusverlust über `applyMove`, Esc stellt die Ursprungsposition her. Ansagen in DE und EN, Bewegungen entprellt, Ränder werden angesagt.

## Commits
- feat(05-04): keyboard-move.js und Verdrahtung in pages/board.js
- test(05-04): dnd-keyboard.spec.js

## Verifikation
Lint grün, 10 neue E2E-Tests grün (Greifen, Spalten-/Positionsbewegung, Persistenz nach Reload, Enter ohne Dialog, Esc, Ränder, Tab, Entprellung, ohne Greifen, EN, leere Spalte).

## Deviations from Plan
None - plan executed as written. Der Test "leere Spalte" leert die letzte Spalte per Service, da das Demo-Board keine leere Spalte hat.

## Human-Verification
Echter Screenreader-Test (NVDA/VoiceOver) bleibt Plan 05-07 vorbehalten.

## Known Stubs
Keine.

## Self-Check: PASSED
