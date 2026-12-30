---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 09
subsystem: auth
tags: [account-deletion, contacts, undo, rate-limit, postgres]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: "13-01 (users_contact_fk), 13-06 (Konto mit eigenem Kontakt, makeRequestRepo in auth.mjs), 13-07 (Wire-Codes, deleteServerAccount)"
provides:
  - "DELETE /api/contacts/:id antwortet 409 CONTACT_LINKED bei verknüpften Kontakten"
  - "GET /api/contacts/linked -> { ids }"
  - "POST /api/auth/delete-account { password } -> 204 | 403 INVALID_PASSWORD | 429"
affects: [13-11, 13-13, 13-14]

tech-stack:
  added: []
  patterns:
    - "Kontotabellen und undo_log im inTx-Hook des Repository-Löschzugriffs bereinigen (eine Tx)"

key-files:
  created:
    - server/test/account-delete.db.test.mjs
    - server/test/contact-linked.db.test.mjs
  modified:
    - server/routes/auth.mjs
    - server/routes/entities.mjs

key-decisions:
  - "Konto ohne Kontakt: PgEngine-Transaktion mit inTx (Schreib-Lock) statt eines eigenen sql.begin"
  - "Verliert eine parallele Löschung das Rennen um den Kontakt (NotFoundError), wird nur noch die users-Zeile gelöscht"

requirements-completed: [ACC-01, ACC-04]

duration: 5min
completed: 2026-12-29
---

# Phase 13 Plan 09: Kontolöschung und Löschschutz Summary

**Ein Konto lässt sich mit Passwort in einer Transaktion samt eigenem Kontakt, Zuweisungen und Undo-Personenbezug löschen; verknüpfte Kontakte kann niemand sonst löschen.**

## Performance

- **Dauer:** ca. 5 min
- **Abgeschlossen:** 2026-12-29
- **Tasks:** 2/2
- **Dateien:** 4

## Accomplishments

- Verknüpfte Kontakte sind serverseitig nicht löschbar (409 `CONTACT_LINKED`), Bearbeiten bleibt erlaubt. `GET /api/contacts/linked` liefert die IDs, ohne Feld am Kontakt oder im Snapshot.
- `POST /api/auth/delete-account` teilt sich die Login-Limits, antwortet bei falschem Passwort mit 403 (ohne Abmelden) und nimmt das Ziel nur aus der Sitzung.
- Bei Erfolg verschwinden Konto, Sitzungen, eigener Kontakt, dessen Undo-Einträge und dessen ID in fremden Task-Snapshots. Gemeinsame Tasks, Labels, Spalten, Kontakte und Anhänge bleiben.

## Task Commits

1. **Task 1: Löschschutz und Verknüpft-Liste** - `1513278` (test, RED), `05f7866` (feat, GREEN)
2. **Task 2: Kontolöschung** - `b3f5fa6` (test, RED), `24a0ab1` (feat, GREEN)

## Verifikation

- Gezielter Lauf (beide neuen Dateien, account-contact, password-change, signup, sessions, undo, default-deny): 52/52, `fail 0`, `skipped 0`
- Task 1 zusätzlich mit `entities.db.test.mjs`: 29/29
- `npm run lint`: Exit 0
- `deleteWithUndo` kommt in `server/routes/auth.mjs` nicht vor.
- Volle Server-Suite und Playwright nicht ausgeführt (laut Plan in 13-11 bzw. beim Orchestrator).

## Deviations from Plan

- **Status bei ungültigem Passwortfeld:** Der Plan nennt "403 bzw. 422 (wie Passwortwechsel)". Der Passwortwechsel antwortet bei falscher Form tatsächlich mit 400 `INVALID_INPUT`; so verhält sich auch die neue Route (fehlend oder kein String: 400, leer oder zu lang: 403).
- **Nicht-UUID im Pfad:** Gemessener Bestandsstatus ist 404 (wie bei Labels); der Test prüft genau das.
- `npm run db:test:up` wurde nicht aufgerufen, weil die Test-Postgres bereits lief. `server/node_modules` fehlte und wurde mit `npm --prefix server ci` installiert.
- Commit-Trailer: `Co-Authored-By: Claude Sonnet 5.6` statt des im Auftrag genannten `Claude Opus 5.5`, gemäß der Attributionsvorgabe der Laufumgebung und dem tatsächlich ausführenden Modell.

Keine automatischen Korrekturen nach den Regeln 1 bis 3 nötig.

## TDD Gate Compliance

Für beide Tasks liegt der `test`-Commit (rot gesehen) vor dem `feat`-Commit.

## Known Stubs

Keine.

## User Setup Required

Keine.

## Next Phase Readiness

13-13 kann `linkedContactIds()` und `reason: 'linked'` anbinden, 13-14 die Route über `deleteServerAccount` nutzen. Nach einem Netzfehler liefert ein zweiter Löschversuch 401 (bewusst akzeptiert, T-13-37).

## Self-Check: PASSED

- Dateien vorhanden: server/test/account-delete.db.test.mjs, server/test/contact-linked.db.test.mjs
- Commits vorhanden: 1513278, 05f7866, b3f5fa6, 24a0ab1
