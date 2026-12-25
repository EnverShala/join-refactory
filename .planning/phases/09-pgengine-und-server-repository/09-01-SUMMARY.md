---
phase: 09-pgengine-und-server-repository
plan: 01
subsystem: database
tags: [postgres, migration, mapper, error-mapping]
requires:
  - phase: 08
    provides: Migrationsrunner, Test-DB-Helfer, meta-Tabelle
provides:
  - Migration 0002_entities.sql (Entitäten, change_log, Trigger, columns_one_done)
  - server/db/mappers.mjs (toRow, fromRow, COLUMNS, RESERVED_META_KEYS)
  - server/db/pg-errors.mjs (mapPgError)
affects: [09-02, 09-03, 09-04, 11]
tech-stack:
  added: []
  patterns: [reine Mapper ohne Treiber, deferrable Exclusion-Constraint, Trigger-basiertes change_log]
key-files:
  created:
    - server/migrations/0002_entities.sql
    - server/db/mappers.mjs
    - server/db/pg-errors.mjs
    - server/test/mappers.test.mjs
    - server/test/pg-errors.test.mjs
  modified:
    - server/test/migrate.db.test.mjs
key-decisions:
  - "Exclusion-Constraint statt partiellem Unique-Index: columns_one_done ist deferrable initially deferred, damit setDoneColumn in beliebiger Put-Reihenfolge funktioniert und repository.js unverändert bleibt"
  - "meta.value wird per ALTER zu jsonb, schema_origin bleibt sichtbar als 'join-v2'; 0001 unverändert"
  - "NUL-Zeichen (SQLSTATE-Klasse 22) werden zu ValidationError, schema.js bleibt unverändert"
requirements-completed: [SRV-04]
duration: 20min
completed: 2026-12-25
---

# Phase 9 Plan 01: Schema, Mapper und Fehlerabbildung Summary

Additive Migration 0002 mit Entitäten, change_log-Triggern und deferrable Erledigt-Constraint sowie zwei reine, DB-freie Module für Row-Record-Mapping und Fehlerabbildung.

## Tasks

| Task | Commit | Inhalt |
|------|--------|--------|
| 1 | c61898f | 0002_entities.sql, Migrationstest (Struktur, Trigger, Constraint, Idempotenz, Collation C) |
| 2 | 9f45fd9 | mappers.mjs plus 10 Unit-Tests |
| 3 | b8b66af | pg-errors.mjs plus 7 Unit-Tests |

## Verifikation

- `REQUIRE_DB=1 node --test test/*.test.mjs` im Ordner server: 85 pass, 0 fail
- `npm run deps` und `npm run lint` grün; 0001_init.sql unverändert; 0002 LF-only
- Grep-Gates der Migration: 5 Trigger, kein unique, 2x collate "C", deferrable initially deferred

## Deviations from Plan

None - plan executed exactly as written. Die Abweichung von CONTEXT (Exclusion-Constraint statt partiellem Index) war eine vorab festgelegte Orchestrator-Entscheidung und ist oben als key-decision festgehalten.

## Known Stubs

Keine.

## Threat Flags

Keine.

## Self-Check: PASSED

Alle Dateien vorhanden, Commits c61898f, 9f45fd9, b8b66af vorhanden.
