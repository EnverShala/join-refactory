---
phase: 08-server-fundament
plan: 04
subsystem: database
tags: [docker-compose, postgres, node-test, test-isolation]
requires:
  - phase: 08-03
    provides: runMigrations, createSql, MIGRATIONS_DIR
provides:
  - docker-compose.yml mit db (127.0.0.1:55432) und db-test (Profil test, tmpfs, 127.0.0.1:55433)
  - server/test/helpers/test-db.mjs (probeDb, dbSkipReason, assertSafeTestTarget, createTestDb, TEST_DATABASE_URL)
  - DB-Tests des Migrationsrunners (laufen automatisch, sobald Test-Postgres erreichbar ist)
affects: [08-06, phase-09]
tech-stack:
  added: []
  patterns: [frische DB pro Testdatei, Skip ohne Docker, REQUIRE_DB=1 erzwingt Fehlschlag]
key-files:
  created:
    - docker-compose.yml
    - server/test/compose.test.mjs
    - server/test/helpers/test-db.mjs
    - server/test/test-db.test.mjs
    - server/test/migrate.db.test.mjs
  modified: []
key-decisions:
  - "POSTGRES_PASSWORD ohne Default und ohne :? in Compose, damit db:test:up ohne .env funktioniert"
patterns-established:
  - "Kindprozess-Tests entfernen NODE_TEST_CONTEXT und nutzen --test-reporter=spec"
requirements-completed: [SRV-01, SRV-02, SRV-05]
duration: 15min
completed: 2026-12-24
---

# Phase 8 Plan 04: Compose und Test-DB-Isolation Summary

Docker-Compose mit Dev- und Test-Postgres (nur Loopback), Test-DB-Helfer mit Schutzprüfungen und sieben DB-Tests des Migrationsrunners, die ohne Docker sauber skippen.

## Tasks

1. docker-compose.yml und Strukturtest: `9db09c0`
2. Test-DB-Helfer und Schutztests: `0e0cc5a`
3. DB-Tests des Runners und Skip-Nachweis per Kindprozess: `63774b5`

## Verifikation

- `npm run test:server` (39 Tests), `npm run lint`, `npm run deps` grün ohne Postgres.
- `docker compose --profile test config -q` ohne POSTGRES_PASSWORD und ohne .env: Exit 0.
- Skip-Meldung "Test-Postgres nicht erreichbar" sichtbar; REQUIRE_DB=1 führt per Kindprozess zu Exit ungleich 0.
- Die sieben DB-Tests (Idempotenz, Drift, fehlende Datei, Rollback, mehrere Statements A1, paralleler Doppellauf, echte Migrationen) und der createTestDb-Restzustandstest wurden NICHT gegen echte Postgres ausgeführt, weil der Docker-Daemon nicht erreichbar war. Annahme A1 (mehrere Statements über `tx.unsafe`) ist damit noch unbestätigt; der Lauf erfolgt im Checkpoint von Plan 06.

## Deviations from Plan

- Im Compose-Strukturtest wurde die Prüfung auf Port-Mappings ohne Host-IP mit einer eigenen Regex umgesetzt (kleine Korrektur der ersten Fassung, keine inhaltliche Abweichung).

## Known Stubs

Keine.

## Self-Check: PASSED
