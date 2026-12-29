---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 06
subsystem: auth
tags: [signup, transaction, contacts, change-log, postgres]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: "Migration 0009 (users_contact_fk, users_contact_id_key, Nachtrag der Bestandskonten)"
  - phase: 11-rest-api
    provides: makeRequestRepo mit inTx-Hook über PgEngine
provides:
  - "Signup legt Konto und eigenen Kontakt in einer Transaktion an"
  - "contactId in Signup, Login, GET und PATCH /api/auth/me"
  - "PATCH /api/auth/me spiegelt den Namen genau einmal in den verknüpften Kontakt"
affects: [Client-Pläne zum eigenen Kontakt, Konto löschen, Import]

tech-stack:
  added: []
  patterns:
    - "Kontotabellen im inTx-Hook eines Repository-Schreibzugriffs mitschreiben (eine Tx, Advisory-Lock, change_log)"

key-files:
  created:
    - server/test/account-contact.db.test.mjs
  modified:
    - server/routes/auth.mjs
    - server/auth/sessions.mjs
    - server/test/auth/signup.db.test.mjs
    - server/test/auth/sessions.db.test.mjs
    - server/test/auth/signup-limits.test.mjs
    - server/test/changes.db.test.mjs
    - server/test/entities.db.test.mjs

key-decisions:
  - "Namensvergleich bei PATCH me gegen den Kontaktnamen, nicht gegen users.name (D-05)"
  - "Bei Versionsrennen am eigenen Kontakt wird bis zu dreimal neu gelesen und verglichen statt 409 an PATCH me zu melden"
  - "Kontonamen werden zusätzlich auf 80 UTF-16-Einheiten (Grenze des Kontaktnamens) geprüft"

patterns-established:
  - "PgEngine-Unique-Verletzungen über err.cause.code und err.cause.constraint_name erkennen"

requirements-completed: [ACC-01]

duration: 6min
completed: 2026-12-29
---

# Phase 13 Plan 06: Serverseitige Team-Identität Summary

**Jede Registrierung erzeugt atomar Konto und eigenen Kontakt, alle Konto-Antworten liefern `contactId`, und eine Umbenennung erzeugt genau eine Kontaktänderung.**

## Performance

- **Dauer:** ca. 6 min
- **Abgeschlossen:** 2026-12-29
- **Tasks:** 2/2
- **Dateien:** 8

## Accomplishments

- Signup läuft über `repo.contacts.create`; der Nutzer wird im `inTx`-Hook eingefügt. Bei `EMAIL_TAKEN` bleiben weder Kontakt noch `change_log`-Eintrag zurück.
- Ein vorhandener Kontakt mit gleicher E-Mail wird weder übernommen noch geändert.
- `PATCH /api/auth/me` schreibt den Kontakt nur, wenn sein Name abweicht. Die Client-Reihenfolge „Kontakt speichern, dann PATCH me“ ergibt genau eine Versionserhöhung.
- Das Ziel kommt ausschließlich aus der Sitzung; die E-Mail bleibt unveränderlich.

## Task Commits

1. **Task 1: Signup-Tx und contactId** - `f016568` (test, RED), `ec42f15` (feat, GREEN)
2. **Task 2: Namensabgleich, Bestandstests** - `4ef4d9f` (test, RED), `8189ddd` (feat, GREEN)

## Verifikation

- `npm run test:server:full`: 423/423, `fail 0`, `skipped 0`
- `npm run lint`: Exit 0
- Playwright wurde nicht ausgeführt (kein Teil der Plan-Verifikation). Die Server-E2E-Specs (`test/e2e-server/`) sehen jetzt je Konto einen zusätzlichen Kontakt; das sollte der Gesamtlauf nach dem Merge mit abdecken.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] sql-Stub in `signup-limits.test.mjs`**
- **Gefunden in:** Task 2 (volle Server-Suite)
- **Problem:** Der Stub ohne Datenbank kannte nur den direkten Insert; mit der Signup-Tx hielt er den Kontakt für bereits vorhanden.
- **Fix:** Der Stub liefert die Zeile nur noch für `insert into users`.
- **Commit:** `8189ddd`

**2. [Rule 2 - Eingabeprüfung] Längengrenze des Kontaktnamens**
- **Gefunden in:** Task 1
- **Problem:** Der Kontoname zählt Zeichen (max. 60), der Kontaktname UTF-16-Einheiten (max. 80). Ein Name aus vielen Emojis wäre erst im Repository gescheitert.
- **Fix:** `validName` prüft beide Grenzen und antwortet mit `INVALID_INPUT`.
- **Commit:** `ec42f15`

**3. [Rule 2 - Robustheit] Versionsrennen beim Umbenennen**
- **Gefunden in:** Task 2
- **Fix:** Bei `ConflictError` wird neu gelesen und verglichen (höchstens drei Versuche); wurde der Kontakt zwischenzeitlich gelöscht, wird nur `users.name` geschrieben. Für diesen Zweig gibt es keinen eigenen Test.
- **Commit:** `8189ddd`

### Weitere Abweichungen

- Die Signatur lautet `repo.contacts.update(id, { name, version })`, nicht wie im Plantext mit separatem Options-Objekt.
- `undo.db.test.mjs` und `attachments.db.test.mjs` brauchten keine Anpassung.
- `npm run db:test:up` wurde nicht aufgerufen, weil die Test-Postgres bereits lief.
- Commit-Trailer: `Co-Authored-By: Claude Sonnet 5.6` statt des im Auftrag genannten `Claude Opus 5.5`, gemäß der Attributionsvorgabe der Laufumgebung und dem tatsächlich ausführenden Modell.

**Gesamt:** 3 automatische Korrekturen, kein Scope-Zuwachs.

## TDD Gate Compliance

Für beide Tasks liegt der `test`-Commit (rot gesehen) vor dem `feat`-Commit.

## Issues Encountered

`server/node_modules` fehlte im Worktree und wurde mit `npm --prefix server ci` installiert.

## Known Stubs

Keine.

## User Setup Required

None - keine externe Konfiguration nötig.

## Next Phase Readiness

`contactId` steht dem Client zur Verfügung. Der Client nutzt bisher noch `meta.selfContactId`; die Umstellung gehört zu den Client-Plänen. ACC-01 ist damit serverseitig erfüllt.

## Self-Check: PASSED

- Datei vorhanden: server/test/account-contact.db.test.mjs
- Commits vorhanden: f016568, ec42f15, 4ef4d9f, 8189ddd
