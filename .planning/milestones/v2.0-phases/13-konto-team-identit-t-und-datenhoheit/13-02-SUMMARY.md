---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 02
subsystem: data
tags: [import, merge, tdd, fractional-index]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: Entscheidungen D-08, D-09, D-12 und RESEARCH Muster 6
provides:
  - "planImport(file, current, { ownContactId, uuid }) – reine Merge-Regeln für Vorschau und Server"
  - "nameKey(s) – Vergleichsform für Spalten- und Labelnamen"
affects: [13-08 Server-Route Import, 13-11 Import-Dialog im Server-Modus]

tech-stack:
  added: []
  patterns: ["Import als reine Planungsfunktion: liefert nur Hinzufügungen, Schreiben übernimmt der Aufrufer"]

key-files:
  created:
    - src/data/import-merge.js
    - test/unit/import-merge.test.mjs
  modified: []

key-decisions:
  - "counts.labels und counts.newLabels sind gleich: gezählt werden nur tatsächlich neu angelegte Labels"
  - "Die Option now aus dem Vertrag entfällt: Zeitstempel stammen immer aus der Datei, parseExport garantiert sie"
  - "Ein Task ohne zuordenbare Spalte wird samt Anhängen verworfen (kommt nach parseExport nicht vor)"

requirements-completed: []

duration: 2min
completed: 2026-12-29
---

# Phase 13 Plan 02: Merge-Regeln für den Import Summary

**`planImport` plant den Import ins Team-Board als reine Funktion: nur Hinzufügungen mit neuen UUIDs, Spalten und Labels per Name zugeordnet, eigener Kontakt per `selfContactId` abgebildet.**

## Performance

- **Dauer:** ca. 2 min
- **Abgeschlossen:** 2026-12-29
- **Tasks:** 2
- **Dateien:** 2 neu

## Accomplishments

- Alle Merge-Regeln aus D-08 sind durch 15 `node:test`-Fälle belegt.
- Die erzeugten Datensätze bestehen `validateRecord`, die Eingaben bleiben unverändert.
- Die Rückgabe enthält die Angaben für die Vorschau nach D-09 (`counts`, `matched`, `created`, `selfMapped`, `sameEmail`).

## Task Commits

1. **Task 1: RED – Tests für planImport** - `534c367` (test)
2. **Task 2: GREEN und REFACTOR – planImport** - `2181cfe` (feat)

Ein eigener Refactor-Commit war nicht nötig.

## Verification

- `node --test test/unit/import-merge.test.mjs test/unit/data-dom-free.test.mjs test/unit/budget.test.mjs`: 32 bestanden, 0 fehlgeschlagen
- `npm run lint`: Exit 0
- TDD-Gate: `test(13-02)` liegt vor `feat(13-02)`; der RED-Lauf scheiterte am fehlenden Modul.

## Hinweise für 13-08 und 13-11

- `ownContactId` muss aus der Sitzung kommen. Ohne ihn wird der Kontakt der Datei normal neu angelegt.
- `columns`, `labels` und `contacts` enthalten nur neue Datensätze; vorhandene werden nie zurückgegeben.
- Der Collator (`de`, `sensitivity: 'base'`, wie in D-08 vorgegeben) ignoriert auch Akzente und Umlaute: „Ärger“ und „Arger“ gelten als derselbe Name.
- Der Standardwert für `uuid` ist `crypto.randomUUID()` und braucht im Browser einen Secure Context (HTTPS oder localhost).

## Deviations from Plan

Keine Auto-Fixes. Eine kleine Abweichung vom Vertrag im Abschnitt `interfaces`: Die Option `now` wird nicht angenommen, weil sie keine Verwendung hätte (siehe key-decisions). Ein übergebenes `now` stört nicht.

## Issues Encountered

None.

## Known Stubs

Keine.

## Self-Check: PASSED

- FOUND: src/data/import-merge.js
- FOUND: test/unit/import-merge.test.mjs
- FOUND: 534c367
- FOUND: 2181cfe
