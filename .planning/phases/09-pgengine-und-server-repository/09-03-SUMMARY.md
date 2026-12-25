---
phase: 09-pgengine-und-server-repository
plan: 03
subsystem: database
tags: [postgres, tests, dom-free, erledigt-invariante]
requires:
  - phase: 09-02
    provides: PgEngine, Contract-Runner, Testhelfer
provides:
  - server/test/pg-engine.db.test.mjs (18 Randfall-Tests gegen Postgres)
  - test/unit/data-dom-free.test.mjs (DOM-Freiheit von src/data)
affects: [09-04, 11]
tech-stack:
  added: []
  patterns: [Trap-Globals im Kindprozess, dynamische Modulliste per readdirSync]
key-files:
  created:
    - server/test/pg-engine.db.test.mjs
    - test/unit/data-dom-free.test.mjs
  modified: []
key-decisions:
  - "replaceAll mit zwei Erledigt-Spalten liefert CONFLICT beim Commit (Repository prüft nicht vorab), Bestand bleibt unverändert"
requirements-completed: [SRV-04]
duration: 10min
completed: 2026-12-25
---

# Phase 9 Plan 03: Randfälle und DOM-Freiheit Summary

18 Zusatztests belegen die PgEngine gegen echte Postgres (Erledigt-Invariante, Reset-Pfade, Parität, Round-Trip, Blob, Rollback, Fehlerabbildung); ein Kindprozess-Test belegt, dass jedes Modul unter `src/data/` ohne DOM-Globals importierbar ist.

## Tasks

| Task | Commit | Inhalt |
|------|--------|--------|
| 1 | 60034eb | pg-engine.db.test.mjs: setDoneColumn in beide Richtungen, CONFLICT bei zwei Erledigt-Spalten, schema_origin-Schutz, Rollback, Parität zu MemoryEngine, Round-Trip, Blob-Kaskade, NUL → VALIDATION, unerreichbare DB → STORAGE_UNAVAILABLE |
| 2 | b596817 | data-dom-free.test.mjs mit 15 Trap-Globals, dynamischer Dateiliste, Smoke und Positivkontrolle |

## Verifikation

- `REQUIRE_DB=1 node --test test/pg-engine.db.test.mjs test/contract-pg.test.mjs` (server): 61 pass, 0 fail, 0 skipped
- `npm run test:unit`: 518 pass, 0 fail; eslint auf neue Dateien grün
- `git diff` auf `src/data` und `test/contract` leer

## Deviations from Plan

None - plan executed exactly as written. Die Tests liefen ohne Anpassung von `pg-engine.mjs` oder `mappers.mjs` grün.

## Known Stubs

Keine.

## Threat Flags

Keine.

## Self-Check: PASSED

Beide Testdateien vorhanden, beide Commits vorhanden.
