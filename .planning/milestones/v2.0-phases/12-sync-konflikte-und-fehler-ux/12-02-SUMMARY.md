---
phase: 12-sync-konflikte-und-fehler-ux
plan: 02
subsystem: api
tags: [sync, polling, abortsignal, retry-after, intl, node-test]
requires:
  - phase: 12-sync-konflikte-und-fehler-ux
    provides: Feed-Route GET /api/changes (entsteht parallel in Plan 12-01)
provides:
  - "http-client: Option signal; Fehler mit status, retryAfter und read"
  - "HttpRepository.changes(since, { signal })"
  - "src/data/poller.js: createPoller, classifyError, backoffDelay, parseRetryAfter"
  - "src/app/sync-logic.js: createChangeBuffer, createAnnounceThrottle, composeAnnouncement, formatLastUpdated"
affects: [12-10, 12-11, 12-13]
tech-stack:
  added: []
  patterns:
    - "DOM-freie Fabrik mit injizierter Uhr, Timer, Zufall und Abruf"
    - "Sequenznummer verwirft veraltete Antworten"
key-files:
  created:
    - src/data/poller.js
    - src/app/sync-logic.js
    - test/unit/poller.test.mjs
    - test/unit/sync-logic.test.mjs
  modified:
    - src/data/http-client.js
    - src/data/http-repository.js
    - test/unit/http-repository.test.mjs
key-decisions:
  - "poller.running bedeutet Automatik eingeschaltet (auch während einer Pause), nur stop() macht es false"
  - "prime() meldet Erfolg über onSuccess, meldet Fehler aber nicht und zählt sie nicht; Retry-After gilt auch dort"
  - "Ohne Cursor (prime gescheitert oder nie aufgerufen) gilt der erste Erfolg als reset"
requirements-completed: [SYNC-04, SYNC-05, SYNC-06]
duration: 6min
completed: 2026-12-29
---

# Phase 12 Plan 02: Client-Bausteine des Syncs Summary

**DOM-freier Poller (Takt 5 s mit Jitter, Pause, Wake, Backoff, Retry-After), abbrechbarer Feed-Zugriff und reine Logik für Änderungspuffer, Ansage-Drossel und relative Zeit.**

## Leistung

- **Dauer:** ca. 6 min
- **Abgeschlossen:** 2026-12-29
- **Aufgaben:** 3 von 3
- **Dateien:** 7

`requirements-completed` übernimmt die IDs aus dem Plan. Dieser Plan liefert dafür nur die Bausteine; sichtbar werden SYNC-04 bis SYNC-06 erst mit der Verdrahtung in späteren Plänen.

## Task-Commits

| Task | RED (Tests) | GREEN (Code) |
|------|-------------|--------------|
| 1: http-client und changes() | `ecbfba9` | `977228d` |
| 2: Poller | `5ccab08` | `3c7ecd9` |
| 3: sync-logic | `7a26a1c` | `4a486e9` |

## Verifikation

- `npm run lint`, `npm run contrast`, `npm run deps`: grün
- `npm run test:unit`: 683 von 684 grün, ein erlaubter Budget-Fall ist rot (siehe unten)
- `poller.js`: kein `setInterval`, keine DOM-Zugriffe; `data-dom-free.test.mjs` grün
- Keine Playwright- und keine Server-Tests (Vorgabe für diese Welle)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] status auch bei 2xx ohne JSON und bei 401 ohne Handler**
- **Gefunden bei:** Task 1
- **Problem:** Beide Fehlerpfade trugen keinen `status`. `classifyError` hätte eine Portalseite und den 401 als `offline` eingestuft.
- **Lösung:** `status` und `read` auch dort gesetzt.
- **Dateien:** `src/data/http-client.js`
- **Commit:** `977228d`

**2. [Rule 2 - Robustheit] Feed-Antwort prüfen, Empfängerfehler abfangen**
- **Gefunden bei:** Task 2
- **Problem:** Eine Antwort ohne ganzzahligen `cursor` oder ohne `changes`-Liste hätte den Cursor zerstört; ein Fehler in `onChanges` hätte den Takt angehalten.
- **Lösung:** Unbrauchbare Antwort zählt als `server`-Fehler; Ausnahmen der Callbacks landen in `console.error`.
- **Dateien:** `src/data/poller.js`
- **Commit:** `3c7ecd9`

Die Deckelung von Retry-After auf 10 Minuten stammt aus dem Threat-Model (T-12-08) und ist umgesetzt.

### Commit-Trailer

Die Commits tragen `Co-Authored-By: Claude Sonnet 5.6` statt des vorgegebenen "Claude Opus 5.5", weil Sonnet 5.6 sie erstellt hat und so auch die Attributionsvorgabe der Sitzung lautet. Die `Claude-Session`-Zeile entspricht der Vorgabe.

## Zurückgestellt

**Budget `login.html`:** JS 58399 B gzip bei Budget 58368 B (31 B darüber). `signup.html` liegt bei 60920 B und ist grün. Die beiden geänderten statischen Module wachsen einzeln gemessen um 232 B (`http-client.js`) und 169 B (`http-repository.js`). Laut `12-VALIDATION.md` darf dieser Fall in Welle 1 und 2 rot sein; Plan 10 Task 2 hebt das Budget mit Messwert an. `test/unit/budget.test.mjs` wurde nicht geändert. Plan 12-03 vergrößert denselben Import-Graphen zusätzlich.

## Hinweise für spätere Pläne

- `GET /api/changes` existiert in diesem Worktree noch nicht (Plan 12-01); erwartet wird `{ cursor: int, changes: [], reset? }`.
- Die Schlüssel `sync.announce.*` und `sync.time.now` müssen noch in die Wörterbücher.
- Der Controller muss den Poller beim Ereignis `closed` des Repositorys stoppen: Bei 401 mit Handler bleibt der Abruf absichtlich offen.

## Known Stubs

Keine.

## Self-Check: PASSED
