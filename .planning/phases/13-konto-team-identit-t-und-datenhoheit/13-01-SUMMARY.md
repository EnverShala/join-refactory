---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 01
subsystem: database
tags: [postgres, migration, backfill, testing]

requires:
  - phase: 10-authentifizierung
    provides: Tabelle users mit contact_id ohne Fremdschlüssel (0005)
  - phase: 09-pgengine
    provides: Tabelle contacts, Migrationsrunner, resetDb
provides:
  - "FK users_contact_fk (on delete set null) und eindeutiger Index users_contact_id_key"
  - "Nachtrag: jedes Bestandskonto hat einen eigenen, neu angelegten Kontakt"
  - "Tabelle imports (id, user_id, created_at) für die Import-Idempotenz"
  - "resetDb, das mit dem neuen FK funktioniert"
affects: [13-06 Signup-Transaktion, Import-Pläne, Konto löschen]

tech-stack:
  added: []
  patterns:
    - "Backfill-Test: Migrationen 0001 bis 0008 in ein Temp-Verzeichnis kopieren, Daten einfügen, dann mit MIGRATIONS_DIR weiter migrieren"

key-files:
  created:
    - server/migrations/0009_account_contact.sql
    - server/test/migrate-account-contact.db.test.mjs
    - server/test/reset-db.db.test.mjs
  modified:
    - server/test/helpers/pg-repo.mjs

key-decisions:
  - "Kein Abgleich per E-Mail im Nachtrag, immer ein neuer Kontakt (D-01)"
  - "resetDb leert contacts per delete, kein truncate-cascade, damit Nutzer und Sitzungen erhalten bleiben"

patterns-established:
  - "Tabellen, auf die users verweist, werden im Testreset per delete geleert"

requirements-completed: []

duration: 3min
completed: 2026-12-29
---

# Phase 13 Plan 01: Datenbankfundament der Team-Identität Summary

**Migration 0009 verknüpft jedes Bestandskonto per Fremdschlüssel und eindeutigem Index mit einem neu angelegten eigenen Kontakt und legt die Tabelle `imports` an; der Testreset kommt mit dem neuen FK zurecht.**

## Performance

- **Dauer:** ca. 3 min
- **Abgeschlossen:** 2026-12-29
- **Tasks:** 2/2
- **Dateien:** 4

## Accomplishments

- Verwaiste `contact_id`-Werte werden genullt, danach bekommt jedes Konto ohne Kontakt einen neuen Kontakt (`version 1`, `phone ''`). Ein vorhandener Kontakt mit gleicher E-Mail bleibt unverknüpft und unverändert.
- `users_contact_fk`, `users_contact_id_key` und `imports` (mit Index auf `created_at`) stehen.
- `resetDb` leert `contacts` per `delete`, Nutzer und Sitzungen bleiben erhalten.

## Task Commits

1. **Task 1: Migration 0009 mit Backfill-Test** - `525d492` (test, RED), `42db52c` (feat, GREEN)
2. **Task 2: resetDb, Reset-Test, volle Server-Suite** - `4a1b036` (fix)

## Verifikation

- Migrationstests: 27/27, keine Skips
- `npm run test:server:full`: 413/413, `fail 0`, `skipped 0`
- `npm run lint`: Exit 0
- Kein Bestandstest musste wegen des FK angepasst werden.
- Playwright wurde nicht ausgeführt. `/__e2e/reset` nutzt denselben `resetDb`; die E2E-Suite fährt der Orchestrator nach dem Merge.

## Decisions Made

Keine über den Plan hinaus.

## Deviations from Plan

Am Code keine. Zum Ablauf:

- `npm run db:test:up` wurde nicht aufgerufen, weil die Test-Postgres bereits auf Port 55433 lief.
- Task 2 hat nur einen Commit: Der Reset-Test wurde vor der Änderung rot gesehen (`cannot truncate a table referenced in a foreign key constraint`), aber zusammen mit dem Fix committet, damit kein Commit mit kaputtem Testreset entsteht.
- Commit-Trailer: `Co-Authored-By: Claude Sonnet 5.6` statt des im Auftrag genannten `Claude Opus 5.5`, gemäß der Attributionsvorgabe der Laufumgebung und dem tatsächlich ausführenden Modell.
- `requirements-completed` bleibt leer: ACC-01 ist erst mit der Signup-Transaktion (Plan 13-06) vollständig.

## Issues Encountered

`server/node_modules` fehlte im Worktree und wurde mit `npm --prefix server ci` installiert.

## User Setup Required

None - keine externe Konfiguration nötig. Die Migration läuft beim nächsten Serverstart automatisch.

## Next Phase Readiness

Plan 13-06 kann `users.contact_id` beim Signup setzen. Das Aufräumen von `imports` (24 h) ist noch nicht implementiert und gehört zu den Import-Plänen.

## Self-Check: PASSED

- Dateien vorhanden: 0009_account_contact.sql, migrate-account-contact.db.test.mjs, reset-db.db.test.mjs, pg-repo.mjs
- Commits vorhanden: 525d492, 42db52c, 4a1b036
