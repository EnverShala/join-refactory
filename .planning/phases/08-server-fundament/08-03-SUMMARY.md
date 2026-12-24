---
phase: 08-server-fundament
plan: 03
subsystem: database
tags: [postgres, migrations, sha256, advisory-lock]
requires: [08-01]
provides:
  - server/db/migrate.mjs (checksum, listMigrations, runMigrations, MigrationError, MIGRATIONS_DIR)
  - server/db/pool.mjs (createSql)
  - server/migrations/0001_init.sql
affects: [08-04, 08-05]
key-files:
  created: [server/db/migrate.mjs, server/db/pool.mjs, server/migrations/0001_init.sql, server/test/migrate-files.test.mjs]
key-decisions:
  - "Checksumme über LF-normalisierten Text, Advisory-Lock-Key 1246710094 als erstes Statement jeder Transaktion"
requirements-completed: [SRV-02]
duration: 10min
completed: 2026-12-24
---

# Phase 8 Plan 03: Migrationsrunner Summary

Eigener SQL-Migrationsrunner mit SHA-256-Checksummen (CRLF/LF-neutral), Lücken-/Dubletten-/Namensprüfung, Drift-Erkennung und pro Datei eigener Transaktion unter `pg_advisory_xact_lock`, plus `createSql`-Pool-Fabrik und `0001_init.sql` (nur `meta`).

## Tasks

1. Dateilogik (checksum, listMigrations) mit 8 Tests ohne Docker: 955bd27
2. runMigrations, createSql, 0001_init.sql (inkl. 2 Tests auf echtes Verzeichnis): 2c22b02

## Verifikation

`node --test` in server: 10/10 grün; `npm run lint` und `npm run deps` grün. `runMigrations` ist noch nicht gegen echte Postgres getestet (Plan 04, Annahme A1: `tx.unsafe` mit mehreren Statements).

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

None.

## Self-Check: PASSED
