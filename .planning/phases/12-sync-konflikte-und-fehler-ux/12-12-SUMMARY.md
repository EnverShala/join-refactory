---
phase: 12-sync-konflikte-und-fehler-ux
plan: 12
subsystem: testing
tags: [e2e, konflikt-ux, sync, a11y, playwright]

requires:
  - phase: 12-sync-konflikte-und-fehler-ux (Pläne 07, 08, 09)
    provides: "Konflikt-UX in Task-, Kontakt-, Spalten-, Label- und Archiv-Dialog"
  - phase: 12-sync-konflikte-und-fehler-ux (Pläne 10, 11)
    provides: "Sync-Verdrahtung, remotechange, window.joinSync"
provides:
  - "test/e2e-server/conflict.spec.js (18 Tests) gegen den echten Server"
  - "Nachweis in network.spec.js, dass der Gast nicht pollt und keine Sync-UI sieht"
affects: [12-13]

tech-stack:
  added: []
  patterns: ["Server-E2E räumt eigene Datensätze vom geteilten Board wieder ab"]

key-files:
  created:
    - test/e2e-server/conflict.spec.js
  modified:
    - test/e2e/network.spec.js

key-decisions:
  - "Für die Konflikttests wird der Takt-Abruf des Editors abgebrochen, damit erst die 409-Antwort von der fremden Änderung berichtet"
  - "IN-10 wird über route.fetch plus route.abort nachgestellt; joinSync.refresh() holt die angekommene Anlage in die Liste hinter dem Dialog"

requirements-completed: [SYNC-02, SYNC-04]

completed: 2026-12-29
---

# Phase 12 Plan 12: Konflikt-UX Ende-zu-Ende Summary

**Die Konflikt-UX ist für Aufgabe, Kontakt, Label und Spalte gegen den echten Server belegt: ohne ausdrückliche Wahl wird nicht überschrieben, und der Gast pollt nicht.**

## Tasks

| Task | Inhalt | Commit |
|------|--------|--------|
| 1 | Aufgabe und Kontakt: beide Aktionen, zwei Viewports, Hinweis bei fremder Änderung, IN-10 | `33ec057` |
| 2 | Label, Spalte, Busy, Archiv-Undo, Gast ohne Polling | `219088d` |

## Verifikation

- `npm run lint`: grün
- `npm run test:e2e:server -- conflict.spec.js`: 23 von 23 (der Filter trifft auch `move-conflict.spec.js`)
- Nach der letzten Aufräum-Änderung: `conflict.spec.js`, `sync.spec.js`, `shared-board.spec.js` als Filter, 38 von 38
- `npm run test:e2e -- network.spec.js --workers=1`: 10 von 10
- Die vollständigen Suiten liefen nicht (Aufgabe des Orchestrators).

Damit ist auch der in Plan 10 offene Dialog-Hinweis über `remotechange` im Browser belegt (Aufgabe und Kontakt).

**Nicht durch diese Tests abgedeckt:** WIP-Dialog-Konflikt, `sync.dialog.*` bei Reset, Archiv-Zeilenaktionen mit Konflikt, Screenreader.

## Deviations from Plan

**1. [Rule 3 - Blocking] Testdaten störten `move-conflict.spec.js`**
- **Found during:** Task 1
- **Issue:** Beide Specs teilen sich ein Board. Die hier angelegten Aufgaben füllten die erste Spalte, und der Drag-Test in `move-conflict.spec.js` wurde rot.
- **Fix:** `conflict.spec.js` löscht im `afterAll` seine Aufgaben, Spalten, Labels und Kontakte.
- **Files modified:** `test/e2e-server/conflict.spec.js`

**2. PATCH statt PUT**
- Der Plan nennt `PUT` für Änderungen. Server und Client nutzen `PATCH`; die Tests folgen dem Code.

Produktfehler haben die neuen Tests nicht aufgedeckt, keine Quelldatei wurde geändert.

## Offene Punkte

- Unverändert aus Plan 07: Die Sperre im Task-Dialog gilt je Button; ein spätes Speicherergebnis nach Schließen und Öffnen einer anderen Aufgabe schreibt noch in den gemeinsamen Dialogzustand. Dafür gibt es keinen Test.

## Known Stubs

Keine.

## Self-Check: PASSED

`test/e2e-server/conflict.spec.js` vorhanden; Commits `33ec057` und `219088d` in der Historie.
