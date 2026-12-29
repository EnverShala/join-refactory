---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 04
subsystem: data
tags: [http-repository, export, import, fetch, timeout]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: HttpRepository, createHttpClient, GET /api/snapshot
provides:
  - "HttpRepository.snapshot() (Gesamtstand ohne Anhangs-Bytes)"
  - "HttpRepository.exportSnapshot() (mit Bytes, höchstens 4 parallel, alles oder nichts)"
  - "HttpRepository.importMerge(text, importId)"
  - "HttpRepository.linkedContactIds()"
  - "optionales timeoutMs je Request im HTTP-Client"
affects: [13-07, 13-08, 13-11]

tech-stack:
  added: []
  patterns:
    - "Begrenzte Parallelität über kleine Worker-Schleife; nach dem ersten Fehler wird nichts Neues angefragt"

key-files:
  created: []
  modified:
    - src/data/http-client.js
    - src/data/http-repository.js
    - test/unit/http-repository.test.mjs

key-decisions:
  - "Liefert der Server für einen Anhang einen abweichenden Blob-Typ, setzt exportSnapshot den Typ aus dem Datensatz, damit die Data-URL im Export stimmt"
  - "Der Import schickt den Dateitext als String (kein Blob nötig); der JSDoc-Typ von raw ist entsprechend erweitert"

patterns-established:
  - "Lange Übertragungen setzen ihr Zeitlimit je Request (timeoutMs), es hat Vorrang vor den Client-Vorgaben"

requirements-completed: [ACC-02, ACC-03, ACC-05]

duration: 6min
completed: 2026-12-29
---

# Phase 13 Plan 04: Datenschicht für Export, Import und Verknüpft-Angabe Summary

**Das Server-Repository lädt das Board samt Anhangs-Bytes (alles oder nichts, höchstens 4 parallel), schickt Importdateien mit 300 s Zeitlimit an `POST /api/import` und liefert die IDs verknüpfter Kontakte.**

## Performance

- **Duration:** ca. 6 min
- **Completed:** 2026-12-29
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- `snapshot()` lädt `GET /api/snapshot` ohne Bytes, `exportSnapshot()` ergänzt alle Anhänge als `blob`; ein Fehler, auch 404, bricht den Export ab.
- `importMerge()` sendet den Rohtext unverändert als `application/json` und gibt die Zahlen des Servers zurück.
- `linkedContactIds()` liest `GET /api/contacts/linked`.
- `replaceAll()` und `clearAll()` bleiben `unsupported` und sind weiter per Test abgesichert.

## Task Commits

1. **Task 1: timeoutMs, snapshot, exportSnapshot** - `f1b27a2` (test), `78cbd84` (feat)
2. **Task 2: importMerge und linkedContactIds** - `939ee9a` (test), `26682eb` (feat)

Beide Aufgaben wurden testgetrieben umgesetzt (RED vor GREEN, kein Refactoring-Commit nötig).

## Verification

- `node --test` für `http-repository`, `wire` und `budget`: 68 Tests, 0 Fehler.
- `npm run lint`: ohne Befund.
- Budget-Test ohne Änderung an `budget.test.mjs` grün.
- Keine E2E-Läufe (Plan betrifft nur die Datenschicht).

## Decisions Made

Siehe `key-decisions` im Frontmatter.

## Deviations from Plan

None - plan executed exactly as written. Zusätzlich zum Plan prüft ein Test, dass 429 mit `status` beim Aufrufer ankommt.

## Issues Encountered

`src/data/wire.js` kennt den Grund `duplicate` noch nicht. Ein 409 `IMPORT_DUPLICATE` kommt im Stand dieses Worktrees als `ConflictError` mit dem Rückfall-Grund `version` an. Die Abbildung auf `reason: 'duplicate'` liefert laut Plan 13-07; der Test hier prüft deshalb nur `CONFLICT` und den Status. Nach dem Merge von 13-07 sollte die Wahrheit "reason 'duplicate'" geprüft werden.

## Known Stubs

Keine.

## Next Phase Readiness

- Plan 13-08 liefert die Route `POST /api/import`; bis dahin ist `importMerge` nur gegen den Fake getestet. Gleiches gilt für `GET /api/contacts/linked`.
- Plan 13-11 setzt beim Export `meta.selfContactId` selbst.

## Self-Check: PASSED

- Geänderte Dateien vorhanden: `src/data/http-client.js`, `src/data/http-repository.js`, `test/unit/http-repository.test.mjs`.
- Commits vorhanden: `f1b27a2`, `78cbd84`, `939ee9a`, `26682eb`.
