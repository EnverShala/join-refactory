---
phase: 07-rechtliches-datenhoheit-h-rtung
plan: 02
subsystem: auth-data
tags: [dat-03, delete-account, backup-prefs, reset]
requires: [07-01]
provides: [LocalAuthGateway.deleteAccount, deleteDatabaseWait, backup-prefs, resetAccountData]
affects: [07-07, 07-08]
key-files:
  created: [src/app/backup-prefs.js, src/app/data-actions.js, test/unit/data-actions.test.mjs]
  modified: [src/app/auth/local-gateway.js, test/unit/auth-gateway.test.mjs]
decisions:
  - "deleteAccount löscht in der Reihenfolge DB, Registry, Session, Konto-ID nur aus der Session"
  - "deleteDatabaseWait toleriert onblocked, harter Timeout 5 s"
metrics:
  tasks: 2
  completed: 2026-12-23
requirements: [DAT-03]
---

# Phase 7 Plan 02: Lösch-Logik Summary

Konto löschen (sichere Reihenfolge DB -> Registry -> Session), tolerantes `deleteDatabaseWait`, kontoscharfe Export-Merker mit reiner Erinnerungsregel (30 Tage, mind. eine Aufgabe, Ruhezeit) und `resetAccountData` für "Alle Daten löschen".

## Commits
- 61947c2: deleteAccount und deleteDatabaseWait
- 957c736: backup-prefs und data-actions

## Deviations from Plan
None - plan executed exactly as written.

## Verification
`npm run test:unit` 434 grün, `npm run lint` sauber. Keine Stubs, keine neue Bedrohungsfläche. Keine manuellen Prüfpunkte.

## Self-Check: PASSED
