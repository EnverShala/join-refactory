---
phase: 02-domain-datenschicht
plan: 02
subsystem: datenschicht
tags: [repository, memory-engine, contract-tests, events]
requires: [02-01]
provides:
  - "src/data/memory-engine.js: MemoryEngine (tx, Snapshot-Rollback, Serialisierung), compareKeys"
  - "src/data/repository.js: Repository (CRUD, restore, meta, change/closed-Ereignisse, BroadcastChannel-Weitergabe)"
  - "src/data/index.js: createMemoryRepository"
  - "test/contract/cases.mjs: 20 importfreie Contract-Fälle"
affects: [02-03, 02-04, 02-05, 02-06]
tech-stack:
  added: []
  patterns: ["Engine-Schnittstelle (tx/stores)", "Ein Aufruf = ein readwrite-Tx", "Ereignisse erst nach Commit", "importfreie Contract-Suite"]
key-files:
  created:
    - src/data/memory-engine.js
    - src/data/repository.js
    - src/data/index.js
    - test/unit/memory-engine.test.mjs
    - test/contract/cases.mjs
    - test/unit/repository-memory.test.mjs
  modified: []
decisions:
  - "Repository.write() ist öffentlich (nicht privat), damit Plan 03 moveTask/Kaskaden im selben Tx-/Ereignismuster ergänzen kann"
  - "Channel-Nachrichten tragen nur {entity, op, id, by}; eingehende Nachrichten werden auf Typ geprüft, eigene (by === instanceId) ignoriert"
  - "Lesezugriffe prüfen ebenfalls closed und werfen StorageUnavailableError('closed')"
metrics:
  duration: "ca. 20 Min"
  completed: 2026-12-22
---

# Phase 2 Plan 02: Repository, MemoryEngine und Contract-Suite Summary

Die gesamte Repository-Logik steht genau einmal in `Repository` über einer Engine-Schnittstelle. Die MemoryEngine verhält sich bei Rollback, Serialisierung, Klonen und Index-Ordnung (Code-Units, Gleichstand nach id) wie IndexedDB. Die importfreie Contract-Suite (20 Fälle) läuft grün gegen das MemoryRepository und ist für den Browser-Lauf gegen IDB in Plan 06 vorbereitet.

## Ergebnis

- Task 1 (9275949): MemoryEngine, 11 Tests (Rollback, Serialisierung, Klonen, DataCloneError, Index, Blob).
- Task 2 (Commit "feat(02-02): Repository ..."): Repository und createMemoryRepository.
- Task 3 (Commit "test(02-02): Contract-Suite ..."): 20 Fälle plus Node-Runner und BroadcastChannel-Test.
- Verifikation: `npm run test:fast` grün (164 Tests, Lint, Kontrast, Deps).

## Deviations from Plan

Keine Regelabweichungen. Hinweis: Tests und Implementierung pro Task gemeinsam committet (Plan `type: execute`, kein TDD-Gate).

## Known Stubs

Keine. `moveTask`, `moveColumn` und Kaskaden folgen planmäßig in Plan 03.

## Threat Flags

Keine neuen Flächen. T-02-06 bis T-02-10 umgesetzt (Whitelist-Patch, Versionsprüfung im Tx, Channel ohne Daten, Referenz- und id-Prüfung, Rollback und Ereignisse nach Commit).

## Self-Check: PASSED
