---
phase: 06-bersicht-erweiterungen
plan: 06
subsystem: board
tags: [filter, search, toolbar, url-state, a11y]
requires: [06-01, 06-04, 06-05]
provides: [board-toolbar, controller-filter-api, url-filter-state]
affects: [board, task-dialog, dnd, keyboard-move]
tech-stack:
  added: []
  patterns: [hidden-toggle ohne Re-Render, replaceState/pushState-URL-Sync, Popover-Chips]
key-files:
  created: [src/board/toolbar.js, styles/components/toolbar.css, test/e2e/filter.spec.js]
  modified: [board.html, src/board/controller.js, src/board/dnd.js, src/board/move.js, src/board/keyboard-move.js, src/task/dialog.js, src/pages/board.js, styles/components/board.css, styles/index.css, src/i18n/de.js, src/i18n/en.js, test/e2e/labels.spec.js]
decisions:
  - "Filter wirkt per hidden auf vorhandene Karten, Daten kommen aus einer Task-Map im Controller"
  - "Dialog-setUrl erhält Filterparameter, nur task/new/column werden entfernt"
metrics:
  tasks: 3
  completed: 2026-12-23
---

# Phase 6 Plan 06: Board-Toolbar mit Suche und Filtern Summary

Sticky Toolbar mit entprellter Volltextsuche (diakritikfrei), vier Filter-Chips (Zuweisung, Label, Priorität, Fällig), Reset, URL-Synchronisierung und entprellter Trefferansage; Filter blendet Karten per `hidden` aus, ohne neu zu rendern.

## Ergebnis
- Controller: `setFilter`, `applyFilter`, `isHiddenByFilter`, `highlightColumn`; Zähler-Chip zeigt sichtbare Zahl (plus verborgenes "von N"), `li.no-matches` je Spalte, Event `board:filtered`.
- DnD, Move und Tastatur-Verschieben arbeiten nur mit `li[data-task-id]:not([hidden])`; Nachbar-IDs bleiben echte Task-IDs.
- Quick-Add und Task-Dialog: bei durch Filter verborgener neuer Aufgabe Ansage bzw. Toast und Fokus auf "Aufgabe anlegen".
- Toolbar: `replaceState` beim Tippen, `pushState` bei Chips, `popstate` und Direktaufruf wenden `parseQuery` an (unbekannte Label-/Kontakt-IDs verworfen); `?column=<id>` hebt Spalte hervor, `?focus=search` fokussiert die Suche und entfernt den Parameter.
- "Labels verwalten" in die Toolbar verschoben.
- E2E: 11 Tests in `filter.spec.js` grün.

## Deviations from Plan
1. [Rule 1 - Bug] `setUrl` im Task-Dialog überschrieb beim Schließen die gesamte Query und verlor den Filter. Es bleiben jetzt alle Parameter außer `task`, `new`, `column` erhalten (`src/task/dialog.js`).
2. [Rule 1 - Bug] `.btn` überschrieb das `hidden`-Attribut des Reset-Buttons; `[hidden] { display: none }` in `toolbar.css`.
3. [Rule 3] `toolbar.css` per `@import` in `styles/index.css` statt `<link>` in board.html (Projektkonvention, Layer-Reihenfolge). Neuer i18n-Schlüssel `filter.all` (de/en) für die Radio-Option "Alle".
4. `labels.spec.js`: Selektor auf `.board-toolbar` angepasst (Button verschoben).
5. Tests nutzen die Demo-Labels (Design, Entwicklung) statt Bug/Feature.

## Offen für den Nachtlauf
Siehe MORNING-CHECKS: manuelle Screenreader-Prüfung der Trefferansage und der Filter-Popovers (NVDA/VoiceOver).

## Self-Check: PASSED
