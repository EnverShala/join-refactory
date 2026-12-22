---
phase: 02-domain-datenschicht
plan: 04
subsystem: datenschicht
tags: [indexeddb, migrations, error-mapping, account-isolation]
requires: [02-02]
provides:
  - "MIGRATIONS/VERSION (v1 legt alle Stores aus STORE_DEFS an)"
  - "openIdb, runTx, mapError, IdbEngine"
  - "dbName und openRepository(accountId) mit Konto-Isolation und BroadcastChannel"
affects: [02-05, 02-06]
key-files:
  created:
    - src/data/migrations.js
    - src/data/idb-engine.js
    - test/unit/errors-map.test.mjs
    - test/unit/data-index.test.mjs
  modified:
    - src/data/index.js
decisions:
  - "BroadcastChannel entsteht erst nach erfolgreichem openIdb, damit bei Fehlern nichts offen bleibt"
  - "ConflictError fuer ConstraintError traegt entity 'constraint' und die Ursprungs-Exception als cause"
metrics:
  duration: "ca. 10 Min"
  completed: 2026-12-22
requirements-completed: [DAT-01, DAT-05]
---

# Phase 2 Plan 04: IndexedDB-Adapter Summary

Der IndexedDB-Adapter ist da: Öffnen mit Migrationsschritten (Version = Array-Länge, v1 idempotent), `runTx` löst nur bei `oncomplete` auf und meldet bei Abbruch die ursprüngliche Ursache, `mapError` bildet Quota, Version, Blob und Constraint typisiert ab. `openRepository(accountId)` prüft die Kennung per Regex, öffnet `join-<accountId>`, legt danach den BroadcastChannel an und markiert das Repository bei `versionchange`/`close` als `closed`.

## Ergebnis

- Commit `feat(02-04)`: Task 1 und Task 2 zusammen (ein logischer Adapter, `type: execute`).
- Unit-Tests: 9 Fälle für `mapError`/Importierbarkeit/fehlendes IndexedDB, 5 für `dbName`/`openRepository`.
- `npm run test:fast` grün (192 Tests, Lint, Deps).
- Browser-Belege (Reload, Migration, Quota, Isolation) folgen in Plan 05 und 06.

## Deviations from Plan

Keine. Zusatz: `runTx` fängt auch einen synchronen Wurf aus `fn` ab (Robustheit).

## Known Stubs

Keine.

## Threat Flags

Keine neuen Flächen. T-02-15 bis T-02-19 umgesetzt, Browser-Belege für T-02-16/17/19 in Plan 05/06.

## Self-Check: PASSED
