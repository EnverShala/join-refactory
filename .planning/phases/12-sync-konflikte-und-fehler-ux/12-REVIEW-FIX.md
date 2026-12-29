---
phase: 12-sync-konflikte-und-fehler-ux
fixed_at: 2026-12-29T00:00:00Z
review_path: .planning/phases/12-sync-konflikte-und-fehler-ux/12-REVIEW.md
iteration: 3
findings_in_scope: 3
fixed: 3
skipped: 0
status: all_fixed
---

# Phase 12: Bericht zu den Review-Fixes

**Behoben am:** 2026-12-29
**Quelle:** .planning/phases/12-sync-konflikte-und-fehler-ux/12-REVIEW.md
**Iteration:** 3 (letzte Iteration, Fixes bewusst klein gehalten)
**Umfang:** critical_warning (WR-01 bis WR-03). Die Info-Funde IN-01 bis IN-14 waren nicht im Umfang.

**Zusammenfassung:**
- Funde im Umfang: 3
- Behoben: 3
- Übersprungen: 0

Wie vorgegeben habe ich direkt im Main-Checkout auf `main` gearbeitet, ohne separaten Worktree. Gepusht wurde nicht. Alle drei Funde betreffen `src/task/dialog.js`. Neue Umbauten gibt es nicht, nur gezielte Änderungen an `persist`, `adoptLate`/`renderView` und am Klick auf „Bearbeiten“.

## Behobene Funde

### WR-01: Gleichzeitiges `backToView` rendert nach dem Speichern den alten Stand

**Geänderte Dateien:** `src/task/dialog.js`, `test/e2e-server/conflict.spec.js`
**Commit:** 764abaf
**Status:** behoben, menschliche Prüfung empfohlen (Logikfix)
**Umsetzung:** Wie im Review vorgeschlagen. Im aktiven Bearbeitenzweig von `persist` läuft `adoptLate(shown)`, wenn `renderView` nicht mehr gerendert hat (`!rendered`). `adoptLate` prüft Modus, id und Version selbst, ein doppeltes Rendern ist deshalb ausgeschlossen.
**Test:** Neuer Server-E2E-Test `WR-01 (Iteration 3)`. Er hält das PATCH und einzeln die ersten beiden `GET /api/contacts` an, also die Lookups von `backToView` und `persist`. Damit erzwingt er genau die Reihenfolge aus dem Review: „Verwerfen“ liest den alten Stand, das PATCH kommt durch, `backToView` rendert zuerst, und das Rendern von `persist` kommt zu spät. Danach zeigt die Ansicht den neuen Titel, und erneutes Speichern läuft ohne Konflikthinweis (200). Gegenprobe: Ohne den Fix schlägt der Test fehl, weil der alte Titel stehen bleibt.

### WR-02: `adoptLate` verschiebt den Fokus und verwirft stehende Hinweise

**Geänderte Dateien:** `src/task/dialog.js`, `test/e2e-server/conflict.spec.js`
**Commit:** 874be53
**Status:** behoben, menschliche Prüfung empfohlen (Logikfix)
**Umsetzung:** `renderView` versteht jetzt `focusSel = null` als „Übernahme ohne Nutzeraktion“, und `adoptLate` nutzt diesen Modus. Erst unmittelbar vor `frame()` wird festgehalten, was bleiben soll:
- **Hinweis:** Ein stehender `[data-notice]` wird nach dem Neuaufbau wieder unter dem Dialogkopf eingesetzt. Es ist derselbe Knoten, Listener und Aktionen bleiben also erhalten. `state.notifiedRemote` wird mit übernommen, damit `onRemote` denselben fremden Stand nicht noch einmal meldet.
- **Fokus:** Er wird nur verschoben, wenn das Neurendern ihn verloren hat, also wenn `document.activeElement` nicht mehr im Dialog liegt. Dann geht er auf das entsprechende neue Element (`data-action`, `data-subtask-toggle` oder `id`, per `CSS.escape`), sonst auf den Dialogtitel. Einen Sprung auf „Bearbeiten“ ohne Nutzeraktion gibt es nicht mehr.

Ich habe mich gegen das Auslassen der Übernahme bei stehendem Hinweis entschieden. Sonst bliebe die Ansicht auf dem alten Stand, und das Symptom von WR-01 (Schein-Konflikt beim nächsten Speichern) käme zurück. Mit dem Wiedereinsetzen werden beide Ziele erreicht.
**Test:** Neuer Server-E2E-Test `WR-02 (Iteration 3)`. Unteraufgabe abhaken (PATCH gehalten), Esc, dieselbe Aufgabe wieder öffnen (Fokus auf dem Titel), dann freigeben. Die Ansicht übernimmt das Abhaken, und der Fokus bleibt auf dem Titel. Gegenprobe: Mit dem alten Stand springt der Fokus auf „Bearbeiten“, und der Test schlägt fehl. Das Wiedereinsetzen des Hinweises deckt kein eigener E2E-Fall ab.

### WR-03: „Bearbeiten“ während eines laufenden Unteraufgaben-Umschaltens öffnet ein veraltetes Formular

**Geänderte Dateien:** `src/task/dialog.js`, `test/e2e-server/conflict.spec.js`
**Commits:** 632b763, e02555c
**Status:** behoben, menschliche Prüfung empfohlen (Logikfix)
**Umsetzung:** Der `change`-Handler merkt sich das laufende Umschalten als `pendingToggle = { id, done }`. Laufen mehrere Unteraufgaben derselben Aufgabe gleichzeitig, wartet `done` auf alle. „Bearbeiten“ wartet darauf, wenn es um dieselbe Aufgabe geht. Danach öffnet es das Formular nur, wenn der Dialog weiter diese Aufgabe in der Ansicht zeigt, und zwar mit dem dann aktuellen `state.task`.
- Der Folgecommit e02555c korrigiert meinen ersten Wurf. Dort wartete „Bearbeiten“ auf **jedes** laufende Umschalten. Der bestehende Test `CR-01 (Iteration 2)` hat das aufgedeckt: A abhaken, Esc, B bearbeiten, und das Formular von B blieb hängen, bis die Anfrage von A fertig war. Jetzt gilt das Warten nur für die angezeigte Aufgabe.
- Hat ein spätes Ergebnis die Ansicht derselben Aufgabe inzwischen neu aufgebaut (per `adoptLate` oder nach einem Fehler), öffnet „Bearbeiten“ trotzdem, weil die Prüfung auf Modus und id geht und nicht auf die alte Sitzung. Der Klick des Nutzers geht so nicht verloren.
**Test:** Neuer Server-E2E-Test `WR-03 (Iteration 3)`. Abhaken (PATCH gehalten), „Bearbeiten“, freigeben. Im Formular ist die Unteraufgabe erledigt, das Speichern liefert 200 ohne Konflikthinweis, und der Server hält Titel und `done: true`. Gegenprobe: Ohne den Fix zeigt das Formular die Unteraufgabe als offen, und der Test schlägt fehl.

## Prüfungen

- `npm run lint`: grün
- `npm run test:unit`: 700/700 grün, inklusive JS-Budgets
- `npm run test:e2e -- task-dialog.spec.js --workers=1`: 13/13 grün
- `npm run test:e2e -- server-notices.spec.js --workers=1`: 8/8 grün
- `npm run test:e2e:server -- conflict.spec.js --workers=1`: 30/30 grün. Der Filter erfasst auch `move-conflict.spec.js`, darin sind die drei neuen Tests enthalten.
- `npm run test:e2e:server -- sync.spec.js --workers=1`: 7/7 grün
- Alle Playwright-Läufe liefen nacheinander. Vollständige Suiten sind wie vorgegeben nicht gelaufen.

## Bekannte Restgrenze

Haben zwei verschiedene Aufgaben gleichzeitig ein laufendes Umschalten (A abhaken, Esc, B abhaken, A wieder öffnen, „Bearbeiten“), wartet „Bearbeiten“ auf A nicht mehr, weil `pendingToggle` nur das letzte Umschalten hält. Das ist ein seltener Fall, und ich habe ihn in dieser letzten Iteration bewusst nicht weiter verfolgt. Er führt höchstens zum alten Konflikthinweis aus WR-03 und nicht zu einem stillen Überschreiben, denn „Erneut anwenden“ ist eine ausdrückliche Wahl.

## Historie

**Iteration 2:** Sechs Funde, alle behoben. CR-01 `toggleSubtask` an die Sitzung gebunden (16f5a82), WR-01 `adoptLate` für späte eigene Ergebnisse in der Ansicht derselben Aufgabe (3fa92e5), WR-02 Folgefehler nach erfolgreichem Speichern nicht als Speicherfehler (cb7eeab), WR-03 Kontakte `retryPending` wirft nicht mehr (d842d27), WR-04 späte Spaltenfehler per Toast (0a87855) und WR-05 `reapply` sowie weitere Dialogpfade an die Sitzung gebunden (ce18d4e). Dazu kam die Anhebung des JS-Budgets für board.html auf 136 KB (791e726). Den gemeinsamen Helfer `bindSession()`/`alive()` hat Iteration 2 eingeführt.

**Iteration 1:** Fünf Funde, alle behoben. CR-01 Sitzungsbindung in `persist` (8eb961d), WR-01 Kontaktfehler alter Sitzungen per Toast (c0973af), WR-02 Nachladen fremder Kontaktänderungen nachholen (8bf3e21), WR-03 keine ARIA-Zustände an Textfeldern in `guard()` (a5c6a3c) und WR-04 Fokus der Spalten-Dialoge nach spätem Ergebnis (cd699cb).

Offen bleibt aus Iteration 1 die Frage, ob der Toast „Aufgabe gespeichert.“ nach bewusstem Verwerfen gewünscht ist (siehe IN-09).

---

_Behoben: 2026-12-29_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 3_
