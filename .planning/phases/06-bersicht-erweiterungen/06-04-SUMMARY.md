---
phase: 06-bersicht-erweiterungen
plan: 04
subsystem: board
tags: [columns, wip-limit, a11y, e2e]
requires: [06-01, 06-02, 06-03]
provides: [column-management-ui, wip-soft-limit]
affects: [board render, board controller]
tech-stack:
  added: []
  patterns: [coalesced load, delegated menu actions, native dialog]
key-files:
  created: [src/board/columns.js, test/e2e/columns.spec.js]
  modified: [src/board/render.js, src/board/controller.js, src/pages/board.js, styles/components/board.css, src/i18n/de.js, src/i18n/en.js, test/e2e/archive.spec.js]
key-decisions:
  - "WIP-Ansage wird nach 700 ms an die Live-Region angehängt, damit Ansagen der Aktion selbst (z. B. Quick-Add) sie nicht verdrängen."
  - "Task-Events überspringen ihr Neurendern, wenn ein Voll-Laden ansteht (genau ein Neurendern bei Spaltenlöschung)."
metrics:
  tasks: 3
  completed: 2026-12-23
requirements: [CUS-01, CUS-02, CUS-03]
---

# Phase 6 Plan 04: Spaltenverwaltung im Board Summary

Jede Spalte hat jetzt ein Menü (umbenennen, WIP-Limit, Erledigt-Markierung, links/rechts, löschen mit Pflicht-Zielspalte), dazu Badges für WIP und Erledigt, "Spalte hinzufügen" am Boardende und eine einmalige WIP-Ansage bei Nutzeraktion.

## Commits
- 7c9c9d2 Spaltenkopf, Menü, Badges, gebündeltes Laden
- 90d573c columns.js, Dialoge, Verdrahtung, i18n-Schlüssel
- Test-Commit: columns.spec.js (10 Fälle), archive.spec.js angepasst, Controller-Dedupe

## Deviations
- [Rule 2] Zwei neue i18n-Schlüssel (`column.delete.choose`, `column.toast.deletedEmpty`) in DE und EN, da Platzhaltertext und Toast ohne Aufgaben fehlten.
- [Rule 1] Task-Events lösten zusätzlich zum Spalten-Laden ein zweites Neurendern aus; `load2` überspringt jetzt, wenn `load` ansteht.
- Plan nennt `--danger-text`; im Projekt existiert nur `--urgent`, dieses wird für den WIP-Rahmen genutzt.
- settings.css-Tweak aus 06-03: `npm test` ist komplett grün.

## Known Stubs
Keine.

## Offen für den Morgen
Screenreader-Prüfung in MORNING-CHECKS.md eingetragen.

## Self-Check: PASSED
