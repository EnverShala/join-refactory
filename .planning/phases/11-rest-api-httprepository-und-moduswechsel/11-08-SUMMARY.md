---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 08
subsystem: data
tags: [httprepository, http-client, rest, contract-suite, 401, tdd]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: Fehler-Wire-Format (11-01), REST-Routen (11-06), Anhang-Routen (11-07)
provides:
  - createHttpClient (src/data/http-client.js)
  - HttpRepository und createHttpRepository (src/data/http-repository.js)
  - Contract-Suite über HTTP in-process
  - PATCH /api/attachments/:id
affects: [11-09]

tech-stack:
  added: []
  patterns:
    - "Alle Aufrufe laufen durch ein Tor (#run): geschlossen, abgemeldet oder ausführen, ohne await vor fetch"
    - "Schreibantworten { data, events } werden als change-Ereignisse mit remote false gemeldet"

key-files:
  created:
    - src/data/http-client.js
    - src/data/http-repository.js
    - test/unit/http-repository.test.mjs
    - server/test/contract-http.db.test.mjs
  modified:
    - server/app.mjs
    - server/routes/attachments.mjs
    - server/test/attachments.db.test.mjs

key-decisions:
  - "PATCH /api/attachments/:id ergänzt, damit attachments.update der Repository-Oberfläche auch im Server-Board funktioniert"
  - "attachments.create liefert wie das Repository den Datensatz mit blob (aus der Eingabe ergänzt)"
  - "Bild-Downloads nutzen wie Uploads das 60-s-Zeitlimit"

patterns-established:
  - "Kein Retry und kein Rückfall auf IndexedDB; Verbindungsfehler tragen remote = true"

requirements-completed: []
completed: 2026-12-29
---

# Phase 11 Plan 08: HttpRepository Summary

**`HttpRepository` mit der Oberfläche des `Repository` über einen schlanken `http-client` (Timeout, Fehlerabbildung, einmaliger 401-Fluss); die unveränderte Contract-Suite läuft über HTTP grün.**

## Accomplishments

- `fetch` startet synchron im Methodenaufruf; `DELETE` nutzt `keepalive` und `content-type: application/json`.
- Nach einem 401 schließt das Repository mit `unauthenticated`. Mit Handler bleiben Aufrufe offen (kein weiterer Request), ohne Handler werfen sie `UNAUTHENTICATED` mit `remote`.
- `restoreDeleted` schickt nur die `undoId`.
- Contract-Suite: 42 von 42 Fällen über HTTP grün, ohne Überspringen; `test/contract/cases.mjs` ist unverändert.

## Task Commits

1. **Task 1: http-client** - `f675a54` (test, RED), `29b91a6` (feat, GREEN)
2. **Task 2: HttpRepository** - `61f1581` (test, RED), `f311b75` (feat, GREEN)
3. **Task 3: Contract-Suite über HTTP** - `317489e` (test)
4. **Ergänzung: PATCH-Route für Anhänge** - `655d9df` (feat, Test und Route in einem Commit)

## Verifikation

- `npm run test:server:full`: 382 von 382 grün, 0 übersprungen.
- `npm run test:unit`: 597 von 597 grün.
- `npm run lint`: ohne Befund.
- E2E nicht ausgeführt: Noch keine Seite importiert die neuen Module.

## Deviations from Plan

**1. [Rule 2 - Fehlende Funktion] `PATCH /api/attachments/:id`**
- **Gefunden bei:** Task 3 (Abgleich der Oberfläche mit den Routen)
- **Problem:** Laut Plan sendet `attachments.update` ein `PATCH`, der Server hatte dafür keine Route (Antwort wäre `NOT_FOUND` gewesen).
- **Lösung:** Route ergänzt (Antwort ohne Bytes, Body-Limit 256 KB), mit Test.
- **Dateien:** `server/app.mjs`, `server/routes/attachments.mjs`, `server/test/attachments.db.test.mjs`
- **Commit:** `655d9df`

**2. Zeitlimit für Downloads:** Der Plan nennt 60 s nur für Uploads. Bild-Downloads bekommen dasselbe Limit, weil sie bis zu 5 MiB groß sind.

**Fallzahl:** Der Plan spricht von 64 Fällen, `cases.mjs` enthält 42.

## TDD Gate Compliance

Task 1 und 2 haben getrennte RED- und GREEN-Commits.

## Hinweise für die Folgepläne (11-09)

- Mit `onUnauthenticated` erfüllt oder verwirft sich nach einem 401 kein Aufruf mehr. Code mit Lade-Zustand bleibt stehen, bis der Handler die Seite wechselt.
- `attachments.list()` ohne `taskId` ergibt im Server-Board `VALIDATION` (das lokale `Repository` listet alle). Die UI ruft derzeit nur mit `taskId` auf.
- `attachments.delete` und `attachments.restoreDeleted` liefern Datensätze ohne `blob`.
- `replaceAll`, `clearAll`, `exportSnapshot` und `attachments.restore` werfen `VALIDATION` mit `reason: 'unsupported'`. Export und Import müssen im Server-Modus ausgeblendet oder abgefangen werden.
- `meta` ist serverseitig auf erlaubte Schlüssel begrenzt: `selfContactId` und `demoSeeded` liefern `undefined`, Schreiben anderer Schlüssel ergibt `VALIDATION`.
- Lokale Prüffehler aus `attachments.create` tragen kein `remote`; `src/task/attachments.js` zeigt dafür die allgemeine Speichermeldung.

## Commit-Trailer

Die Commits tragen laut Auftrag `Co-Authored-By: Claude Opus 5.5`. Ausgeführt wurde der Plan von Claude Sonnet 5.6, das auch die Umgebungsvorgabe nennt. Die Commits sind nicht gepusht.

## Known Stubs

Keine.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: endpoint | server/routes/attachments.mjs | Neue Schreibroute `PATCH /api/attachments/:id`; hinter CSRF, Sitzung und Default-deny, Felder und Version prüft das Repository |

## Self-Check: PASSED

- Dateien vorhanden: `src/data/http-client.js`, `src/data/http-repository.js`, `test/unit/http-repository.test.mjs`, `server/test/contract-http.db.test.mjs`
- Commits vorhanden: `f675a54`, `29b91a6`, `61f1581`, `f311b75`, `317489e`, `655d9df`
