---
phase: 12-sync-konflikte-und-fehler-ux
plan: 06
subsystem: ui
tags: [board, sync, fokus, scroll, gate, hervorhebung, undo]

requires:
  - phase: 12-sync-konflikte-und-fehler-ux (Plan 03)
    provides: Dialog- und Toast-Bausteine
  - phase: 12-sync-konflikte-und-fehler-ux (Plan 04)
    provides: Schlüssel sync.focus.* und Stil .is-remote-changed
provides:
  - "Atomares Neurendern des Boards mit Erhalt von Fokus, Scroll und Eingaben"
  - "initBoard gibt zusätzlich highlightRemote, takeFocusMessage, setApplyGate, retryPending, reloadAll zurück"
  - "Mover-Ereignis moveidle und eingereihtes Rückgängig"
affects: [12-10]

tech-stack:
  added: []
  patterns:
    - "Zweiphasig: alle Daten laden, dann synchron tauschen"
    - "Sequenznummer: ein veralteter Abruf wird verworfen und neu geholt"

key-files:
  created: []
  modified:
    - src/board/controller.js
    - src/board/move.js

key-decisions:
  - "rerender(ids) holt nur Aufgaben; Spalten und Nachschlagetabellen wechseln ausschließlich beim vollen Laden"
  - "Ein fehlgeschlagenes fremdes Nachladen lässt das sichtbare Board stehen und wird über retryPending() nachgeholt"
  - "Der Nachbarkarten-Fokus gilt auch bei eigenen Läufen; die Meldung wird nur bei fremden hinterlegt"
  - "Rückgängig auf eine inzwischen gelöschte Karte meldet server.gone.task"

requirements-completed: [SYNC-04, SYNC-05, SYNC-06]

completed: 2026-12-29
---

# Phase 12 Plan 06: Atomares Board-Neurendern und Übernahme-Schnittstellen Summary

**Das Board lädt erst und tauscht dann in einem Schritt, hält Fokus, Scroll und Eingaben und bietet Gate, Hervorhebung, Fokusmeldung und `moveidle` für Plan 10. Im Browser ist das noch nicht geprüft.**

`requirements-completed` übernimmt die IDs aus dem Plan. Sichtbar werden SYNC-04 bis SYNC-06 erst mit der Verdrahtung in Plan 10.

## Task-Commits

| Task | Inhalt | Commit |
|------|--------|--------|
| 1 | Zweiphasiges Neurendern, Fokus, Scroll, Eingaben, Boot-Fehler im Servermodus | `f532a6c` |
| 2 | Gate, Hervorhebung, reloadAll, moveidle, eingereihtes Undo | `473afb6` |

## Verifikation

- `npm run lint`, `npm run deps`, `npm run contrast` (734 Prüfungen): grün
- `npm run test:unit`: 694 von 699, die 5 roten sind JS-Budgets (siehe unten)
- **Nicht ausgeführt:** die im Plan verlangten Specs `board`, `board-settled`, `columns`, `dnd-keyboard`, `move-menu`, `filter` (Vorgabe: kein Playwright in den parallelen Executors). Die zugehörigen Akzeptanzkriterien sind offen; der Orchestrator prüft sie nach dem Merge.
- Die grep-Kriterien beider Tasks sind erfüllt.
- Keyed-DOM-Diff: nicht gebaut. Ob der Fokus ohne ihn im Browser hält, muss der E2E-Lauf zeigen.

## JS-Budget

| Seite | JS B gzip | Budget B | Stand |
|-------|-----------|----------|-------|
| board | 130303 | 131072 | grün, nur noch 769 B Reserve |
| contacts | 71337 | 70656 | rot (bekannt) |
| index | 15536 | 12288 | rot (bekannt) |
| login | 62158 | 58368 | rot (bekannt) |
| signup | 64598 | 61440 | rot (bekannt) |
| settings | 59466 | 59392 | rot, **nicht auf der Liste der erlaubten Fälle** |

- `settings` liegt 74 B über dem Budget. `controller.js` und `move.js` gehören nicht zu dieser Seite; die Überschreitung stammt also nicht aus diesem Plan.
- `controller.js` wächst gzip um rund 3,1 KB, `move.js` um rund 0,3 KB. Plan 10 verdrahtet weiteren Code ins Board und wird dessen Budget voraussichtlich überschreiten.
- Gemessen im CRLF-Checkout. Das Budget wurde nicht geändert.

## Deviations from Plan

**1. [Rule 1 - Bug] Veraltete Abrufe**
Parallele Läufe konnten einen neueren Stand mit einem älteren überschreiben. Eine Sequenznummer verwirft den älteren Abruf und holt neu. Commit `f532a6c`.

**2. [Rule 1 - Bug] Aufruf während des Nachziehens ging verloren**
`reading` wurde vor dem abschließenden Neurendern zurückgesetzt. Ein ausdrückliches `reload()` in diesem Fenster hätte bei geschlossenem Gate nicht getauscht. `reading` bleibt jetzt bis zum Ende des Durchlaufs gesetzt. Commit `f532a6c`.

**3. [Rule 1 - Bug] ensureAdd nahm der Eingabe den Fokus**
Der Knoten "Spalte hinzufügen" wird nur noch umgehängt, wenn er nicht schon am Ende steht, und beim vollen Tausch nicht ausgehängt. Deshalb steht statt `board.replaceChildren(...nodes)` ein gezieltes Entfernen und Einfügen.

**4. [Rule 2 - Robustheit] Fremdes Nachladen mit Netzfehler**
Statt das Board durch die Fehlerbox zu ersetzen, bleibt es stehen; `retryPending()` holt nach.

**5. Commit-Trailer**
Die Commits tragen wie ausdrücklich vorgegeben `Co-Authored-By: Claude Opus 5.5`. Ausgeführt hat diesen Plan Claude Sonnet 5.6.

## Offene Punkte für Plan 10

- **Gate-Lücke beim Mover:** Fremde Änderungen während einer Geste merkt der Mover als `dirty` vor und lädt sie danach **ungegated** über `flushDirty()`. War inzwischen ein Dialog offen, wird trotzdem getauscht, und es entsteht keine Fokusmeldung. Der Plan deckt diesen Weg nicht ab. Plan 10 sollte Änderungen bei laufender Geste puffern oder `flushDirty` das Gate durchreichen.
- `takeFocusMessage()` nach `reloadAll` bzw. `retryPending` abholen. Wird ein fremdes Laden mit einem eigenen zusammengelegt, gilt der Durchlauf als eigener und hinterlegt keine Meldung.
- Die E2E-Nachweise für Rollback und Spalten-Konflikt nach einer fremden Runde stehen planmäßig in `sync-busy.spec.js`.

## Known Stubs

Keine. `setApplyGate`, `highlightRemote`, `takeFocusMessage`, `retryPending`, `reloadAll` und `moveidle` haben bis Plan 10 noch keine Aufrufer.

## Self-Check: PASSED

`src/board/controller.js` und `src/board/move.js` vorhanden; Commits `f532a6c` und `473afb6` in `git log`.
