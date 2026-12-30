---
phase: 12-sync-konflikte-und-fehler-ux
plan: 09
subsystem: ui
tags: [konflikt-ux, dialog-hinweis, busy-guard, spalten, labels, archiv, a11y]
requires:
  - phase: 12-sync-konflikte-und-fehler-ux (Plan 03)
    provides: notify mit title/actions, guard, Toast-Region im Dialog, closeWithDialog
  - phase: 12-sync-konflikte-und-fehler-ux (Plan 04)
    provides: Texte server.conflict.*, server.delete.*, conflict.*
provides:
  - "Spalten-Dialoge schließen erst bei Erfolg, Konflikt- und Lösch-UX im Dialog"
  - "Labels-Dialog meldet im Dialog, sendet beim Löschen die Version"
  - "Archiv mit Busy-Guard und Lösch-Toast, der mit dem Dialog endet"
affects: [12-10, 12-12]
tech-stack:
  added: []
  patterns:
    - "Spätes Ergebnis nur anwenden, wenn dialog.open && form.isConnected (Dialoge werden wiederverwendet)"
    - "Zeile nach der Antwort erneut vergleichen, damit guard() keine Änderung verschluckt"
key-files:
  created: []
  modified:
    - src/board/columns.js
    - src/board/labels-dialog.js
    - src/task/archive.js
key-decisions:
  - "Fremd gelöschte Spalte: Fokus auf das Spaltenmenü der ersten Spalte (must_haves, bestehender E2E-Test), nicht auf die Überschrift"
  - "Label löschen sendet jetzt version; ohne sie gäbe es keinen Lösch-Konflikt"
  - "Bei anderen Fehlern bleibt die Label-Löschbestätigung offen und zeigt den Hinweis (D-11, D-12)"
requirements-completed: [SYNC-02]
completed: 2026-12-29
---

# Phase 12 Plan 09: Konflikt- und Fehler-UX für Spalten, Labels und Archiv Summary

**Spalten-, Label- und Archiv-Dialoge zeigen Konflikte und Fehler im Dialog, überschreiben nach 409 nur auf ausdrücklichen Wunsch und ignorieren doppeltes Absenden.**

## Tasks

| Task | Inhalt | Commit |
|------|--------|--------|
| 1 | Spalten-Dialoge offen bis zur Antwort, Konflikt- und Lösch-UX | `ff1ced8` |
| 2 | Labels-Dialog mit Dialog-Hinweis und Busy-Guard, Archiv mit Toast im Dialog | `795c37a` |

Die Ausführung wurde zwischen Task 1 und dem Commit von Task 2 durch das Nutzungslimit unterbrochen. Der uncommittete Stand wurde geprüft und unverändert übernommen.

## Verifikation

- `npm run lint`, `npm run deps`: grün. `npm run contrast` (vor der Unterbrechung): grün.
- `node --test test/unit/archive.test.mjs test/unit/label-logic.test.mjs`: 10 bestanden, 0 Fehler.
- `npm run test:unit`: 694 bestanden, 5 rot (nur Budget-Fälle, siehe unten).
- **Nicht im Browser geprüft.** Keine Playwright- und keine Server-Tests (Vorgabe). Fokus, Hinweisposition, Konfliktaktionen und das Archiv-Undo sind ungetestet; neue Tests für diese Pfade sind nicht entstanden.

## Budget (JS, B gzip, dieser Checkout)

| Seite | Messwert | Budget | Stand |
|-------|----------|--------|-------|
| board | 130148 | 131072 | grün, 924 B Reserve |
| contacts | 71337 | 70656 | rot (bekannt) |
| index | 15536 | 12288 | rot (bekannt) |
| login | 62158 | 58368 | rot (bekannt) |
| signup | 64598 | 61440 | rot (bekannt) |
| settings | 59466 | 59392 | **rot, 74 B, nicht in der erlaubten Liste** |

`settings` lädt keine der drei hier geänderten Dateien. Rechnerisch entsteht die Überschreitung aus Welle 1 (59216 B aus Plan 03 plus die Änderungen an `session-expiry.js` aus Plan 05). Plan 10 Task 2 sollte `settings` mit anheben. `board` hat vor den weiteren Plänen der Welle 2 wenig Luft. Kein Budget wurde geändert.

## Deviations from Plan

**1. [Vorrang must_haves] Fokus nach fremd gelöschter Spalte**
- Der Task-Text nennt die erste Spaltenüberschrift. `must_haves` und `move-conflict.spec.js` erwarten das Spaltenmenü; so ist es umgesetzt.

**2. [Rule 1 - Bug] 404 beim Spaltenlöschen kann die Zielspalte meinen**
- Existiert die zu löschende Spalte nach dem Neuladen noch, bleibt der Dialog mit neuen Zielen und `server.delete.columnConflict` offen.
- Commit `ff1ced8`

**3. [Rule 2] Label löschen mit Version**
- `repo.labels.delete(id, { version })` statt ohne Version.
- Commit `795c37a`

**4. [Rule 1 - Bug] Zeilenänderung während einer laufenden Anfrage**
- Ein reiner Guard hätte eine zweite Änderung (Name, dann Farbe) still verworfen. Nach der Antwort wird die Zeile erneut verglichen.
- Commit `795c37a`

**5. [Rule 2 - a11y] Ansage nach "Rückgängig" im Archiv**
- Bei offenem Modal ist `#announcer` inert. Dort erscheint jetzt ein Toast im Dialog statt `announce()`.
- Commit `795c37a`

**6. Spätes Ergebnis nach geschlossenem Spalten-Dialog**
- Meldung per `notify` ohne Konfliktaktionen (`server.conflict.generic`), weil die Eingaben nicht mehr vorhanden sind.

## Hinweise

- Der Hinweis aus Wave 1 zu `createOnce`/`gone` betrifft den Labels-Dialog nicht: Er legt Labels direkt über `repo.labels.create` an.
- Commit-Trailer wie vorgegeben (`Claude Opus 5.5`).

## Known Stubs

Keine.

## Self-Check: PASSED

Die drei geänderten Dateien sind vorhanden, die Commits `ff1ced8` und `795c37a` liegen im Branch.
