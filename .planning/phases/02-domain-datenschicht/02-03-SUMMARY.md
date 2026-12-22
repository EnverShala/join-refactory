---
phase: 02-domain-datenschicht
plan: 03
subsystem: datenschicht
tags: [repository, fractional-index, kaskaden, contract-tests]
requires: [02-02]
provides:
  - "Repository#moveTask / moveColumn (Nachbarn rein, Schlüssel raus, Rebalancing)"
  - "Atomare Lösch-Kaskaden (Anhänge, assigneeIds, labelIds, Spalte mit moveTasksTo)"
  - "14 weitere Contract-Fälle (insgesamt 34)"
affects: [02-04, 02-05, 02-06]
key-files:
  modified:
    - src/data/repository.js
    - test/contract/cases.mjs
decisions:
  - "Rebalancing nummeriert die ganze Spalte mit keysBetween(null,null,n) neu und schreibt nur Karten, deren Schlüssel sich ändert (version+1, move-Ereignis)"
  - "Zusätzliche Ereignisse (Kaskaden, Rebalancing) werden über eine Closure-Liste an toEvents gereicht"
metrics:
  duration: "ca. 15 Min"
  completed: 2026-12-22
requirements-completed: [DAT-01]
---

# Phase 2 Plan 03: Verschieben und Kaskaden Summary

`moveTask` und `moveColumn` nehmen nur Nachbar-IDs und berechnen den Fractional-Index-Schlüssel im Repository in einem Tx. Bei gleichen Schlüsseln oder mehr als 48 Zeichen wird die Liste im selben Tx neu nummeriert. Löschen läuft atomar mit Kaskaden.

## Ergebnis

- Commit `feat(02-03)`: Task 1 und Task 2 zusammen, weil beide `repository.js` und `cases.mjs` ändern.
- Nachbar außerhalb der Zielspalte: `ConflictError('neighbor')`. Beide Nachbarn gesetzt: `ValidationError`. Unbekannte Spalte oder Task: `NotFoundError`.
- `delete`: Task entfernt Anhänge, Kontakt und Label werden aus allen Tasks entfernt (version+1), nicht leere Spalte nur mit `moveTasksTo` (sonst `not_empty`). Die Versionsprüfung kommt vor jeder Kaskade.
- Verifikation: `npm run test:fast` grün (178 Tests, Lint, Deps). Contract-Suite weiterhin importfrei.

## Deviations from Plan

Keine. Tests und Implementierung der beiden Tasks in einem Commit (kein TDD-Gate, `type: execute`).

## Known Stubs

Keine.

## Threat Flags

Keine neuen Flächen. T-02-11 bis T-02-14 umgesetzt und per Contract belegt.

## Self-Check: PASSED
