---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 04
subsystem: ui
tags: [board, verschieben, optimistic-locking, a11y, servermodus, tdd]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: notify() und die i18n-Schlüssel move.error.conflict, server.gone.* (Plan 11-03)
provides:
  - "src/board/task-queue.js: createTaskQueue() mit run(id, fn) und pending(id)"
  - "Board-Moves senden die version und laufen je Karte nacheinander"
  - "Fehlerzweige für Konflikt und Fremdlöschung bei Karten, Spalten und Labels"
affects: [11-05, 11-10, 11-11, 11-12]

tech-stack:
  added: []
  patterns:
    - "Schreibvorgänge je Datensatz als Promise-Kette; version erst im Auftrag lesen"
    - "Neuladen und Dialog-Neurendern vor notify(), sonst geht der Hinweis im Dialog verloren"

key-files:
  created:
    - src/board/task-queue.js
    - test/unit/task-queue.test.mjs
    - test/e2e/move-conflict.spec.js
  modified:
    - src/board/move.js
    - src/board/move-menu.js
    - src/board/controller.js
    - src/board/columns.js
    - src/board/labels-dialog.js
    - test/unit/budget.test.mjs

key-decisions:
  - "Schlägt ein Move fehl, werden die bereits wartenden Moves derselben Karte verworfen; sie beruhen auf einem veralteten Stand"
  - "getVersion liefert das Maximum aus taskMap und der letzten Move-Antwort, weil ein parallel laufendes Rendern noch die alte version lesen kann"
  - "Bei fremd gelöschtem Label stößt labels-dialog Board und Filter über ein change-Ereignis am Repository an (kein neuer Parameter, pages/board.js bleibt unverändert)"

requirements-completed: [SYNC-03, SYNC-07]

duration: ca. 25min
completed: 2026-12-29
---

# Phase 11 Plan 04: Versioniertes Verschieben und Fremdlöschung Summary

**Board-Moves senden die `version`, laufen je Karte nacheinander und behandeln Konflikt und Fremdlöschung mit Neuladen, Meldung und gesetztem Fokus.**

`requirements-completed` stammt aus dem Plan-Frontmatter. Dieser Plan deckt von SYNC-03 das Verschieben ab und von SYNC-07 Karten beim Verschieben sowie Spalten und Labels; der Rest folgt in anderen Plänen.

## Performance

- **Dauer:** ca. 25 min
- **Tasks:** 3 von 3
- **Dateien:** 9

## Task Commits

1. **Task 1: Task-Queue je Karte** - `73d5e55` (test, RED), `9f482fd` (feat, GREEN)
2. **Task 2: Move mit version, Serialisierung, Fehlerzweige** - `779fe5c` (feat)
3. **Task 3: 404-Zweige für Spalten und Labels** - `a16d8dc` (feat)
4. **Zusätzliche E2E** - `e7d5893` (test)

## Verifikation

- `npm run test:unit`: 566 von 566 grün.
- `npm run lint`: ohne Befund.
- E2E (Edge, 2 Worker), gezielt: dnd, dnd-keyboard, move-menu, move-service, columns, labels, board, board-settled (96 grün); task-dialog, archive, filter, keyboard-flow (30 grün); neue move-conflict (6 grün).
- Die volle E2E-Suite und die Server-Tests wurden nicht ausgeführt. Der Servermodus selbst ist noch nicht geprüft; die neuen E2E erzeugen Konflikt und Löschung lokal durch direkte Änderungen in IndexedDB.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] JS-Budget für board.html angehoben**
- 109 auf 111 KB in `test/unit/budget.test.mjs`. Messwert am Ende: 113073 B gzip bei 113664 B Budget (591 B Luft, CRLF-Checkout).
- Folgepläne mit weiterem Board-Code müssen das Budget voraussichtlich erneut anheben; bei parallelen Änderungen an dieser Zeile ist ein Merge-Konflikt möglich.

**2. [Rule 1 - Bug] Hinweis im Task-Dialog wäre sofort wieder verschwunden**
- `move-menu.js` rendert den Dialog nach dem Move neu. `applyMove` nimmt deshalb `onRollback` entgegen, das bei einem Fehlschlag nach dem Neuladen und vor `notify` läuft.

**3. [Rule 1 - Bug] Fokus in der Spaltenverwaltung ging bei Fehlern verloren**
- `fail` wartet jetzt auf das Neuladen, erst danach wird der Fokus gesetzt. Ist die Spalte weg, geht er auf das Menü der ersten Spalte.

**4. [Rule 2] Kleinere Ergänzungen**
- 404 mit `entity === 'columns'` beim Verschieben (Zielspalte gelöscht) meldet `server.gone.column` statt `server.gone.task`.
- Auch `move.error` läuft über `notify`, damit die Meldung bei offenem Dialog im Dialog steht.
- Erfolgreiches Speichern im Labels-Dialog entfernt einen alten Server-Hinweis (UI-SPEC §1).
- Spalten, die wegen eines Folgeauftrags nicht neu gerendert wurden, werden gesammelt und beim letzten Auftrag nachgeholt.

## Offene Punkte

- **Für Plan 11-05 (aus 11-03 übernommen):** `askDiscard` und `keep-editing` in `src/task/dialog.js` müssen `.inline-notice:not([data-notice])` verwenden.
- "Rückgängig" im Verschiebe-Toast behält die Sperre `if (isBusy()) return` (CR-01). Läuft gerade ein anderer Schreibvorgang, bewirkt der Klick nichts; bei Server-Latenz wird das wahrscheinlicher.
- Endet der Move einer Karte, während der Move einer anderen noch läuft, kann das Rerender die zweite Karte kurz an den alten Platz setzen. Aus dem Code abgeleitet, nicht nachgestellt.
- Ein 409 beim Label-Speichern meldet weiter per Toast, der bei offenem Dialog inert ist (bestehendes Verhalten, laut Plan unverändert).

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: `src/board/task-queue.js`, `test/unit/task-queue.test.mjs`, `test/e2e/move-conflict.spec.js`
- Commits vorhanden: `73d5e55`, `9f482fd`, `779fe5c`, `a16d8dc`, `e7d5893`
