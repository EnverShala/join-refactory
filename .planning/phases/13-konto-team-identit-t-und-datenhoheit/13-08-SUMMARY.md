---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 08
subsystem: api
tags: [import, transaktion, idempotenz, rate-limit, body-limit, postgres]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: "planImport (13-02), users.contact_id und imports-Tabelle (13-01, 13-06), Wire-Code IMPORT_DUPLICATE"
provides:
  - "POST /api/import?importId=<uuid>: atomarer Merge-Import, Antwort { data: { tasks, contacts, columns, labels, attachments }, events: [] }"
  - "registerImportRoutes(app, deps)"
  - "Limit importUser (10 je 15 min) und höchstens ein gleichzeitiger Import"
affects: [13-11 Import-Dialog im Server-Modus]

tech-stack:
  added: []
  patterns:
    - "Massenschreiben direkt über PgEngine-Stores in einer Tx, Idempotenz-Eintrag im inTx-Hook"

key-files:
  created:
    - server/routes/import.mjs
    - server/test/import.db.test.mjs
  modified:
    - server/app.mjs
    - server/main.mjs
    - server/middleware/rate-limit.mjs
    - server/test/helpers/api.mjs
    - tools/e2e-server.mjs

key-decisions:
  - "Bei belegtem Import-Platz antwortet die Route mit 503 BUSY und Retry-After (wie die Auth-Routen) und gibt die Rate-Limit-Reservierung zurück"
  - "ownContactId zählt nur, wenn der Kontakt im innerhalb der Tx gelesenen Stand noch existiert"
  - "Abgelehnte Dateien (422/413) zählen gegen das Rate-Limit"

requirements-completed: [ACC-02, ACC-03, ACC-05]

duration: 5min
completed: 2026-12-29
---

# Phase 13 Plan 08: Server-Route für den Merge-Import Summary

**`POST /api/import` prüft eine `join-export`-v1-Datei erneut und fügt sie in einer einzigen Transaktion dem Team-Board hinzu, idempotent über `importId` und ohne jeden Ersetzen- oder Massenlösch-Weg.**

## Performance

- **Dauer:** ca. 5 min
- **Abgeschlossen:** 2026-12-29
- **Tasks:** 2/2
- **Dateien:** 7

## Accomplishments

- Prüfung (Schema, Magic Bytes, kein SVG, `uploadLimit`, `uploadMaxPerTask`, `verifyImage`) läuft vor der Transaktion; jeder spätere Fehler rollt alles zurück, auch den `imports`-Eintrag.
- Eigenes Body-Limit `EXPORT_LIMITS.fileBytes + 1024`, hinter Sitzung und CSRF.
- Roundtrip belegt: Server-Snapshot, `buildExport`, erneuter Import; jede Task zweimal mit gleichem Inhalt und gleichen Anhangs-Bytes, neue IDs, Spalten und Labels nicht verdoppelt.
- Lastfall 2000 Tasks: 2,8 s im Einzellauf, 3,9 s bei parallel laufenden Testdateien (Grenze `WRITE_TIMEOUTS.lockMs` = 5 s).
- `DELETE` auf `/api/snapshot` und auf ganze Sammlungen liefert 404, `mode=replace` 422.
- Purge-Lauf entfernt `imports`-Einträge nach 24 h.

## Task Commits

1. **Task 1: Route, Body-Limit, Rate-Limit, Purge** - `8cb7633` (test, RED), `15d5cb9` (feat, GREEN)
2. **Task 2: Roundtrip, Lastfall, ACC-05** - `2be58f4` (test)

## Verifikation

- Gezielter Lauf (`import`, `changes`, `attachments`, `app`, `auth/rate-limit`, `auth/default-deny`): 92/92, `fail 0`, `skipped 0`
- `test/unit/budget.test.mjs`, `test/unit/data-dom-free.test.mjs`: 17/17
- `npm run lint`: Exit 0
- Volle Server-Suite und Playwright wurden nicht ausgeführt (laut Plan in 13-11 bzw. durch den Orchestrator).

## Deviations from Plan

Keine Auto-Fixes. Abweichungen:

- `npm run db:test:up` wurde nicht aufgerufen, weil die Test-Postgres bereits lief.
- `makeApiApp` hat zusätzlich eine Option `limits` bekommen, damit das Rate-Limit mit dem Produktionswert testbar ist.
- Commit-Trailer: `Co-Authored-By: Claude Sonnet 5.6` statt des im Auftrag genannten `Claude Opus 5.5`, gemäß der Attributionsvorgabe der Laufumgebung und dem tatsächlich ausführenden Modell (wie in 13-06).

## TDD Gate Compliance

Task 1: `test`-Commit (12 von 13 rot gesehen) vor dem `feat`-Commit. Task 2 ergänzt nur Nachweise für bereits vorhandenes Verhalten; die neuen Tests waren sofort grün und haben keinen `feat`-Commit.

## Offene Risiken

- Der Import schreibt zeilenweise. Die Formatgrenze erlaubt 20 000 Datensätze je Liste; hochgerechnet aus dem Lastfall hielte ein solcher Import den Schreib-Lock deutlich länger als 5 s, parallele Schreiber bekämen dann 503. Gemessen ist das nicht. Abhilfe wären Sammel-Inserts (RESEARCH Alternatives).
- Der Purge der `imports`-Einträge hat keinen eigenen Test.

## Hinweise für 13-11

- Request: `Content-Type: application/json`, Body ist der Rohtext der Datei, optional `X-Join-Instance`.
- Fehler: 409 `IMPORT_DUPLICATE`, 413 `QUOTA`, 422 `VALIDATION`, 429 `RATE_LIMITED`, 503 `BUSY` (jeweils mit `Retry-After` bei 429 und `BUSY`).
- `events` ist leer; der Client muss nach dem Import neu laden.

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: server/routes/import.mjs, server/test/import.db.test.mjs
- Commits vorhanden: 8cb7633, 15d5cb9, 2be58f4
