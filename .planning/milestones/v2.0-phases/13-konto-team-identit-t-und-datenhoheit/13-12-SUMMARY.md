---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 12
subsystem: contacts
tags: [identity, contacts, task-dialog, server-mode]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: "13-04 (HttpRepository.linkedContactIds), 13-05 (i18n-Texte), 13-07 (selfContactId, Account.contactId), 13-09 (Löschschutz im Server)"
provides:
  - "Kontakte-Seite, Task-Dialog und Kontakt-Aktionen bestimmen den eigenen Kontakt modusgerecht"
  - "Konto-Kontakte ohne Löschen-Button, mit Hinweis"
  - "deleteContact/updateContact mit Optionsobjekt { account } (13-13 kann version ergänzen)"
affects: [13-13, 13-15]

tech-stack:
  added: []
  patterns:
    - "account wird von der Seite bis in Controller und Dialog durchgereicht; Identität nur über selfContactId(repo, account)"

key-files:
  created: []
  modified:
    - src/app/contacts/actions.js
    - src/app/contacts/controller.js
    - src/task/dialog.js
    - src/pages/contacts.js
    - src/pages/board.js
    - test/unit/contacts-undo.test.mjs

key-decisions:
  - "Schlägt linkedContactIds() fehl, gilt eine leere Menge; die Liste lädt trotzdem, der Server verweigert das Löschen verknüpfter Kontakte selbst"
  - "Keine Budgetanhebung nötig, budget.test.mjs bleibt unverändert"

requirements-completed: [ACC-01]

completed: 2026-12-29
---

# Phase 13 Plan 12: Team-Identität im Client Summary

**Jeder Server-Nutzer sieht seinen eigenen Kontakt mit „(Du)“, und Kontakte mit Konto bieten kein Löschen mehr an.**

## Accomplishments

- Kontakte-Seite, Task-Dialog und Kontakt-Aktionen nutzen `selfContactId(repo, account)`. Im Server-Modus zählt nur `account.contactId`, nie `meta.selfContactId` (D-04).
- Eigener Kontakt im Server-Modus: [Bearbeiten] und `contacts.selfNoteServer` mit Link „Konto löschen“ auf `/settings#daten`.
- Mit anderem Konto verknüpfter Kontakt: [Bearbeiten] und `contacts.linkedNote` mit dem Kontaktnamen. „Löschen“ wird in beiden Fällen nicht erzeugt (D-05).
- Die Verknüpft-Liste wird in `load()` und `applyRemote()` parallel zur Kontaktliste geladen. Lokal und Gast verhalten sich wie bisher.
- D-03 (zuweisbar, Initialen-Avatar) brauchte keine Änderung.

## Task Commits

1. **Task 1: selfContactId an allen Aufrufstellen** - `14e339c` (test, RED), `fcb53a7` (feat)
2. **Task 2: Verknüpft-Hinweise, Liste laden** - `22deb33` (feat)

## Verification

- `node --test` für budget, contacts-undo, i18n und csp: 55 Tests, 0 Fehler. contacts-undo, self-contact und mode-call-sites: 11 Tests, 0 Fehler.
- `npm run lint`: ohne Befund.
- `contacts.spec.js` und `task-dialog.spec.js` (Projekt edge, statisch, 2 Worker): 24 bestanden.
- Die Server-Modus-Zweige der Kontakte-Seite sind hier nicht automatisiert geprüft; die E2E-Abnahme liegt in Plan 13-15.

## Budget

B gzip, Worktree mit CRLF-Checkout. Keine Grenze geändert.

| Seite | gemessen | Grenze | Reserve |
|---|---|---|---|
| board.html | 140373 | 141312 | 939 |
| contacts.html | 76797 | 77824 | 1027 |

## Deviations from Plan

None - plan executed exactly as written. `test/unit/budget.test.mjs` steht in `files_modified`, musste aber nicht angepasst werden.

## Known Stubs

Keine.

## Next Phase Readiness

- Der Link `/settings#daten` setzt den Abschnitt „Daten“ aus dem parallelen Einstellungs-Plan voraus.
- 13-13 ergänzt `version` im Optionsobjekt von `deleteContact` und behandelt `reason: 'linked'`. Bis dahin zeigt ein vom Server abgelehntes Löschen die allgemeine Fehlermeldung.

## Self-Check: PASSED

- Geänderte Dateien vorhanden und committet.
- Commits vorhanden: `14e339c`, `fcb53a7`, `22deb33`.
