---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 14
subsystem: ui
tags: [settings, account-deletion, datenhoheit, dialog, e2e, a11y]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: "ServerAuthGateway.deleteServerAccount (13-07), POST /api/auth/delete-account (13-09), runExport und Daten-Abschnitt (13-11)"
provides:
  - "openServerAccountDelete({ root, account, gateway, repo, trigger }) in src/app/account-delete-server.js"
  - "Kontolöschung im Server-Modus Ende-zu-Ende mit E2E-Nachweis"
affects: [13-15, 13-16]

tech-stack:
  added: []
  patterns:
    - "Dialoginhalt wird beim ersten Öffnen per h() aufgebaut, das Modul erst beim Klick geladen"

key-files:
  created:
    - src/app/account-delete-server.js
    - test/e2e-server/account-delete.spec.js
  modified:
    - src/app/data-settings-server.js
    - styles/components/settings.css

key-decisions:
  - "Der Export-Knopf im Dialog ruft runExport selbst auf und hält das Ereignis an, damit der Abschnitts-Handler nicht zusätzlich exportiert"
  - "Jeder Aufräumschritt hat eine eigene Fehlerbehandlung und eine Zeitgrenze von 3 s"
  - "Das Passwortfeld wird nach jedem Fehler geleert, nicht nur bei falschem Passwort (T-13-49)"

requirements-completed: [ACC-04]

duration: ca. 6min
completed: 2026-12-29
---

# Phase 13 Plan 14: Kontolöschung im Server-Modus Summary

**„Konto löschen“ öffnet im Server-Modus einen Dialog mit fünf Folgen und Passwortbestätigung, räumt danach die lokalen Reste auf und leitet zur Anmeldung weiter.**

## Performance

- **Dauer:** ca. 6 min
- **Abgeschlossen:** 2026-12-29
- **Tasks:** 2/2
- **Dateien:** 4

## Accomplishments

- Leeres und falsches Passwort zeigen einen Feldfehler ohne Abmelden; 429 und Serverfehler stehen als Meldung im Dialog.
- Während der Anfrage sind alle Knöpfe und Esc gesperrt, es geht genau eine Anfrage raus.
- Nach Erfolg verschwinden Entwurf, Export-Merker und `join-<id>`; `join-accounts` wird nicht neu angelegt.
- Im Team-Board bleibt die gemeinsame Aufgabe, Zuweisung und Kontakt des gelöschten Kontos sind weg.
- Der unter „Known Stubs“ in 13-11 genannte Knopf ohne Funktion ist damit verdrahtet.

## Task Commits

1. **Task 1: Dialog, Passwort, Busy, Fehler, Aufräumen** - `c492bcd` (feat)
2. **Task 2: E2E** - `40580f7` (test)

## Verifikation

- `npm run test:e2e:server -- account-delete.spec.js`: 6/6 (inkl. Fußmessung bei 320×568).
- `npm run test:e2e:server -- data-server.spec.js`: 7/7.
- Unit-Tests: 759/759, `npm run lint` ohne Befund.
- Die volle E2E-Suite und die Server-Suite wurden nicht ausgeführt (Orchestrator).

## Budget

`test/unit/budget.test.mjs` unverändert. `settings.html` (B gzip, CRLF-Checkout): JS 61299 von 61440 (unverändert, neuer Code nur per `import()`), CSS 25340 von 25600.

**Achtung für Folgepläne:** Beim CSS der Einstellungsseite bleiben nur 260 B Reserve.

## Deviations from Plan

- Kein Regelfall 1 bis 3: Die Spec lief beim ersten Mal grün. Nur ein Lint-Befund in der neuen Spec (doppelt deklarierte Globals) wurde vor dem Commit behoben.
- Ergänzt gegenüber dem Plan: Tests für 429/500 und für die Sperre während der Anfrage; das Passwort-Anzeigen wird beim Schließen zurückgesetzt.
- Commit-Trailer: `Co-Authored-By: Claude Sonnet 5.6` statt des im Auftrag genannten `Claude Opus 5.5`, gemäß der Attributionsvorgabe der Laufumgebung und dem ausführenden Modell (wie in 13-09 und 13-11).

## Nicht geprüft

axe-Lauf und Sichtprüfung des Dialogs (beide Themes und Sprachen, UI-SPEC §10) waren nicht Teil dieses Plans.

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: `src/app/account-delete-server.js`, `test/e2e-server/account-delete.spec.js`.
- Commits vorhanden: `c492bcd`, `40580f7`.
