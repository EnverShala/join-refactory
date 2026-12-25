---
phase: 09-pgengine-und-server-repository
plan: 04
subsystem: database
tags: [postgres, tests, concurrency, change-log]
requires:
  - phase: 09-03
    provides: PgEngine, Testhelfer, Randfalltests
provides:
  - server/test/pg-concurrency.db.test.mjs (SC2)
  - server/test/change-log.db.test.mjs (SC3)
affects: [11, 12]
tech-stack:
  added: []
  patterns: [Commit-Reihenfolge aus min(seq) je by ableiten, eigene PgEngine-Instanz je Aufrufer]
key-files:
  created:
    - server/test/pg-concurrency.db.test.mjs
    - server/test/change-log.db.test.mjs
  modified:
    - .planning/MORNING-CHECKS.md
key-decisions:
  - "Listenreihenfolge innerhalb einer Spalte wird über die Engine (byColumn) geprüft, nicht über repo.tasks.list (sortiert nach id)"
requirements-completed: [SRV-04]
duration: 15min
completed: 2026-12-25
---

# Phase 9 Plan 04: Parallelität und change_log Summary

Parallelität (genau ein Sieger bei gleicher Version, eindeutige Move-Reihenfolge aus der Commit-Reihenfolge) und atomares change_log (Kaskaden, Upsert, Rollback, by-Isolation, Lock-Invariante, Datensparsamkeit) sind gegen echte Postgres belegt; das Phasen-Gate ist grün.

## Tasks

| Task | Commit | Inhalt |
|------|--------|--------|
| 1 | f8064d3 | 3 Parallelitätstests, 3 Läufe hintereinander grün |
| 2 | 0866f43 | 11 change_log-Tests |
| 3 | f2c3147 | Phasen-Gate, MORNING-CHECKS ergänzt |

## Verifikation

- `test:server:full`: 160 pass, 0 fail, 0 skipped
- `test:unit`: 518 pass; `deps` und `lint` Exit 0
- `src/data`, `test/contract`, `0001_init.sql` gegenüber 340ea14 unverändert; `0002_entities.sql` nur in einem Commit

## Deviations from Plan

Eine Testannahme korrigiert (Test, nicht Engine): `repo.tasks.list` sortiert nach id, daher wird die Spaltenreihenfolge über `getAllByIndex('byColumn')` geprüft. Sonst keine Abweichungen; `pg-engine.mjs` blieb unverändert.

## Known Stubs

Keine.

## Threat Flags

Keine.

## Self-Check: PASSED
