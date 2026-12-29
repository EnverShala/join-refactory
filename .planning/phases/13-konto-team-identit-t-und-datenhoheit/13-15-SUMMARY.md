---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 15
subsystem: testing
tags: [e2e, playwright, identity, contacts, conflict]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: "13-06 (eigener Kontakt je Konto), 13-09 (Löschschutz), 13-12 (Team-Identität im Client), 13-13 (versionsgeschütztes Löschen)"
provides:
  - "Browser-Abnahme der Team-Identität in test/e2e-server/account.spec.js"
  - "Browser-Abnahme des Kontakt-Löschens mit Version in test/e2e-server/conflict.spec.js"
affects: []

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - test/e2e-server/account.spec.js
  modified:
    - test/e2e-server/conflict.spec.js

key-decisions:
  - "Konto-Kontakte der Testnutzer bleiben im geteilten Board; aufgeräumt werden nur die selbst angelegten Kontakte und Aufgaben"

requirements-completed: [ACC-01, SYNC-02]

completed: 2026-12-29
---

# Phase 13 Plan 15: Abnahme Team-Identität und Kontakt-Löschen Summary

**Die Team-Identität und das versionsgeschützte Kontakt-Löschen sind jetzt gegen den echten Server im Browser belegt; ein Produktfehler trat nicht auf.**

## Accomplishments

- `account.spec.js` (5 Fälle): eigener Kontakt nach der Registrierung neben einem unveränderten Kontakt gleicher E-Mail, Zuweisung im Task-Dialog, „(Du)“ je Nutzer, Hinweise ohne Löschen-Button, Namensabgleich nach dem Poll, `CONTACT_LINKED`.
- `conflict.spec.js` (5 neue Fälle): „Aktuellen Stand laden“, „Trotzdem löschen“, Esc, fremd gelöschter Kontakt, inzwischen verknüpfter Kontakt (409 per `page.route` nachgestellt).

## Task Commits

1. **Task 1: account.spec.js** - `c74888d` (test)
2. **Task 2: conflict.spec.js** - `ec851f0` (test)

## Verifikation

- `npm run test:e2e:server -- account.spec.js`: 5/5.
- `npm run test:e2e:server -- conflict.spec.js`: 35/35 (der Filter erfasst auch `move-conflict.spec.js`).
- `npm run lint`: ohne Befund.
- Volle Server-E2E-Suite: `npm run test:e2e:server` 213/213 in 8,7 min.
- Nicht geprüft: Screenreader und axe auf dem Konfliktdialog; statische E2E-Suite (laut Vorgabe ausgelassen).

## Deviations from Plan

- Keine automatischen Korrekturen an Produktivcode.
- Die Anlage einer Aufgabe antwortet mit 200 statt 201; die Spec prüft deshalb nur auf Erfolg.
- `server/node_modules` fehlte im Worktree und wurde mit `npm --prefix server ci` installiert.

## Known Stubs

Keine.

## Self-Check: PASSED

- Datei vorhanden: test/e2e-server/account.spec.js
- Commits vorhanden: c74888d, ec851f0
