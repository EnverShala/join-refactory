---
phase: 02-domain-datenschicht
plan: 01
subsystem: datenschicht
tags: [errors, fractional-index, schema, validation, uuid]
requires: []
provides:
  - "src/data/errors.js: RepositoryError und fünf Fehlerklassen mit stabilem code"
  - "src/data/fractional-index.js: keyBetween, keysBetween (Base62, CC0)"
  - "src/data/schema.js: Enums, LIMITS, STORE_DEFS, createId, isUuid, normalizeCreate, normalizePatch, validateRecord"
affects: [02-02, 02-03, 02-04, 02-05]
tech-stack:
  added: []
  patterns: ["Feld-Whitelist pro Entität", "Fehler über code statt instanceof", "Node-importierbare Module ohne Top-Level-Browserzugriff"]
key-files:
  created:
    - src/data/errors.js
    - src/data/fractional-index.js
    - src/data/schema.js
    - test/unit/errors.test.mjs
    - test/unit/fractional-index.test.mjs
    - test/unit/schema.test.mjs
  modified: []
decisions:
  - "Patch lehnt id, createdAt, updatedAt, order und unveränderliche Felder (tasks.columnId, attachments.taskId/blob) mit code 'invalid' ab"
  - "normalizeCreate nimmt den Parameter uuid entgegen (Vertrag), vergibt aber keine ID; das Repository vergibt sie (nur eine gültige mitgegebene id wird übernommen)"
  - "Subtask-IDs werden bereits in der Normalisierung per createId vergeben"
metrics:
  duration: "ca. 15 Min"
  completed: 2026-12-22
---

# Phase 2 Plan 01: Fehler, Fractional Index und Schema Summary

Reine, DOM-freie Bausteine der Datenschicht: fünf typisierte Fehlerklassen, der getestete Base62-Fractional-Index und ein Schema mit synchroner Validierung (Whitelist, Prototype-Pollution-Schutz, gesammelte Feldfehler) sowie den gemeinsamen Store-Definitionen.

## Ergebnis

- Task 1 (247737a): errors.js und fractional-index.js, 10 Tests (8 Referenzwerte, 5000 Zufallseinfügungen mit festem LCG-Seed, 200-fach Anhängen/Voranstellen).
- Task 2 (3e258a6): schema.js, 13 Tests (UUID inkl. getRandomValues-Fallback, Defaults, `__proto__`, Mehrfachfehler, Anhänge, validateRecord).
- Verifikation: `node --test` (23 Tests grün), `npx eslint src/data test/unit` und `npm run deps` ohne Fehler.

## Deviations from Plan

Keine Regelabweichungen. Hinweise:
- TDD-Gate: Tests und Implementierung pro Task wurden gemeinsam in einem `feat`-Commit abgelegt (kein separater `test`-Commit für RED). Der Plan ist `type: execute`, daher kein Gate-Verstoß.
- Ein Lint-Fund (ungenutzte Variable im Test) wurde vor dem Commit behoben.

## Known Stubs

Keine.

## Threat Flags

Keine neuen Angriffsflächen. T-02-01 bis T-02-03 und T-02-05 sind umgesetzt und getestet (Whitelist, `__proto__`, Typ-/Größenlimits, `getRandomValues`-Fallback).

## Self-Check: PASSED

Alle sechs Dateien vorhanden, Commits 247737a und 3e258a6 existieren.
