---
phase: 03-shell-auth-kontakte
plan: 06
subsystem: auth
tags: [demo-seed, guest, indexeddb]
requires: [03-02]
provides: [seedDemo, guest demo data]
affects: [src/app/auth/local-gateway.js]
key-files:
  created: [src/app/demo/demo-de.js, src/app/demo/demo-en.js, src/app/demo/seed.js, test/unit/demo-seed.test.mjs]
  modified: [src/app/auth/local-gateway.js]
decisions:
  - "Seed-Flag demoSeeded wird zuletzt gesetzt; bei Fehler Gast-DB löschen und einmal wiederholen, sonst AuthError STORAGE"
metrics:
  completed: 2026-12-22
---

# Phase 3 Plan 06: Demo-Seed für Gast Summary

Idempotenter Gast-Seed (4 Spalten, 5 Labels, 6 Kontakte, 12 Tasks, DE/EN strukturgleich), eingebunden in `logInGuest` unter `navigator.locks`.

## Commits
- Demo-Module DE/EN
- seedDemo und logInGuest-Einbindung plus Unit-Test

## Deviations from Plan
None. `npm test` (142 E2E plus Unit) grün.

## Hinweise
- Gast erhält keinen (Du)-Kontakt, Session mit remember:false.
- Echter Browser-Pfad (Web Lock, deleteDatabase-Retry) nur über Unit-Tests mit Memory-Repo abgedeckt; siehe MORNING-CHECKS.

## Self-Check: PASSED
