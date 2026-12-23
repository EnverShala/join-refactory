---
phase: 07-rechtliches-datenhoheit-h-rtung
plan: 01
subsystem: data
tags: [export, import, indexeddb, repository, validation]
requires: []
provides:
  - "src/data/export.js: buildExport, parseExport, migrate, validateGraph, ImportError, dataUrlToBlob, blobToDataUrl, exportFileName"
  - "Repository.exportSnapshot, replaceAll, clearAll; clear() in beiden Engines"
  - "test/fixtures/make-export.mjs (makeExport)"
affects: [07-export-ui, 07-import-ui, 07-delete-all, perf-seeding]
tech-stack:
  added: []
  patterns: ["Format-Dokument mit schemaVersion und Migrationskette", "ein Tx über sechs Stores", "Gesamt-Nachricht entity '*' schließt andere Tabs"]
key-files:
  created:
    - src/data/export.js
    - src/data/export-migrations.js
    - test/fixtures/make-export.mjs
    - test/unit/export.test.mjs
    - test/unit/replace-all.test.mjs
  modified:
    - src/data/repository.js
    - src/data/idb-engine.js
    - src/data/memory-engine.js
key-decisions:
  - "Fehlermeldungen von ImportError enthalten nur Code und Pfad, nie Feldwerte"
  - "Andere Tabs schließen ihr Repository bei entity '*' (markClosed), kein change-Event"
requirements-completed: [DAT-02, DAT-03, DAT-04]
duration: 25min
completed: 2026-12-23
---

# Phase 7 Plan 01: Datenkern für Export, Import und Löschen Summary

Exportformat `join-export` v1 mit strikter, migrierender Import-Validierung sowie atomarem `replaceAll`/`clearAll` im Repository.

## Ergebnis

- `parseExport` prüft in fester Reihenfolge Größe, JSON, Format, Version (neuere abgelehnt, ältere migriert), `validateRecord` je Datensatz, Anhänge (nur vier Bildtypen, Magic-Bytes, Größe == size) und den Referenzgraphen. Meta wird per Allowlist übernommen, `__proto__` verworfen.
- `replaceAll` und `clearAll` laufen in einem Tx über alle sechs Stores; Fehler mittendrin rollt zurück (Test mit injiziertem Fehler). `persist` bleibt, bei `clearAll` auch `demoSeeded`.
- Lokal genau ein `reset`-Event; andere Tabs erhalten `{entity:'*'}` und schließen ihr Repository.
- 21 Tests in `export.test.mjs`, 6 in `replace-all.test.mjs`, alle grün; ESLint sauber.

## Commits

- cab914f: Exportformat und Import-Validierung
- 0ad2620: replaceAll, clearAll, exportSnapshot

## Deviations from Plan

None - plan executed as written. (`ValidationError` trägt `fields` statt `issues`; entsprechend angepasst.)

## Verifikation

`npm test`: 450 bestanden, 2 rote E2E im Projekt edge (`labels.spec.js` Fokus-Flake, grün bei Wiederholung; `perf-filter.spec.js` INP-Probe 528 ms durch Rechnerlast beziehungsweise Seed-Timeout). Beides ist bereits in MORNING-CHECKS.md dokumentiert und unabhängig von diesem Plan (nur Datenschicht ergänzt, keine UI). Das Seeding wird in einem späteren Plan auf `replaceAll` umgestellt.

## Known Stubs

Keine.

## Self-Check: PASSED
