---
phase: 09-pgengine-und-server-repository
plan: 02
subsystem: database
tags: [postgres, engine, contract-tests, advisory-lock]
requires:
  - phase: 09-01
    provides: Migration 0002, Mapper, mapPgError
provides:
  - server/db/pg-engine.mjs (PgEngine, WRITE_LOCK)
  - server/test/helpers/pg-repo.mjs (resetDb, makeRepoFactory, assertAdapter)
  - server/test/contract-pg.test.mjs (Contract-Runner gegen Postgres)
affects: [09-03, 09-04, 11]
tech-stack:
  added: []
  patterns: [dünner Speicher-Adapter hinter unverändertem Repository, globaler Advisory-Lock je Schreib-Tx]
key-files:
  created:
    - server/db/pg-engine.mjs
    - server/test/helpers/pg-repo.mjs
    - server/test/contract-pg.test.mjs
  modified: []
key-decisions:
  - "WRITE_LOCK = 1246710095n, getrennt vom Migrationsrunner-Key 1246710094"
  - "meta.value wird als JSON-Text mit ::text::jsonb geschrieben, sonst kodiert postgres.js Strings doppelt"
requirements-completed: [SRV-04]
duration: 20min
completed: 2026-12-25
---

# Phase 9 Plan 02: PgEngine und Contract-Runner Summary

PgEngine mit serialisierten Schreib-Transaktionen (Advisory-Lock, transaktionslokales join.by) und REPEATABLE-READ-Lesetransaktionen; die unveränderte Contract-Suite (42 Fälle) läuft grün gegen Postgres.

## Tasks

| Task | Commit | Inhalt |
|------|--------|--------|
| 1 | 47e0058 | pg-engine.mjs: tx, StoreApi, IDB-Sortierung, meta-Schutz, mapPgError |
| 2 | 8f63b52 | pg-repo.mjs Helfer und contract-pg.test.mjs |

## Verifikation

- `REQUIRE_DB=1 node --test test/*.test.mjs` im Ordner server: 128 pass, 0 fail, 0 skipped
- Contract-Runner: 43 Tests (42 Fälle plus Vollständigkeit) grün
- `npm run deps`, `npm run lint`, `npm run test:server` grün
- cases.mjs und repository.js unverändert; Grep-Gates (unsafe, truncate, sql.end, Key 1246710094) = 0

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] meta-Wert doppelt JSON-kodiert**
- **Found during:** Task 2 (Fall meta-Roundtrip)
- **Issue:** `${json}::jsonb` ließ postgres.js den String erneut als JSON-String kodieren; Lesen lieferte `'{"a":1}'` statt Objekt.
- **Fix:** Cast auf `::text::jsonb`.
- **Files modified:** server/db/pg-engine.mjs
- **Commit:** 47e0058

## Known Stubs

Keine.

## Threat Flags

Keine.

## Self-Check: PASSED

Dateien vorhanden, Commits 47e0058 und 8f63b52 vorhanden.
