---
phase: 12-sync-konflikte-und-fehler-ux
fixed_at: 2026-12-29T00:00:00Z
review_path: .planning/phases/12-sync-konflikte-und-fehler-ux/12-REVIEW.md
iteration: 2
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 12: Bericht zu den Review-Fixes

**Behoben am:** 2026-12-29
**Quelle:** .planning/phases/12-sync-konflikte-und-fehler-ux/12-REVIEW.md
**Iteration:** 2
**Umfang:** critical_warning (CR und WR). Die Info-Funde IN-01 bis IN-10 waren nicht im Umfang.

**Zusammenfassung:**
- Funde im Umfang: 6
- Behoben: 6
- Übersprungen: 0

Wie vorgegeben habe ich direkt im Main-Checkout auf `main` gearbeitet, ohne separaten Worktree. Gepusht wurde nicht.

## Gemeinsame Lösung im Task-Dialog

CR-01, WR-01, WR-02 und WR-05 haben dieselbe Ursache: Asynchrone Pfade fassen nach einem `await` den Dialog an, ohne zu prüfen, ob es noch derselbe Dialog ist. Deshalb gibt es jetzt in `src/task/dialog.js` einen Helfer statt mehrerer Einzelpflaster:

- `bindSession()` hält die laufende Dialogsitzung fest und liefert `alive()`, also gleiche Sitzung und Dialog offen. `persist`, `toggleSubtask`, `reapply`, `loadCurrent`, `backToView`, „Bearbeiten“, das Verschiebemenü und der Labels-Abgleich nutzen ihn.
- `renderView` und jetzt auch `renderEdit` nehmen `live` entgegen. Ist die Sitzung abgelöst, rendern sie nicht und öffnen keinen geschlossenen Dialog wieder.
- `adoptLate(task)` übernimmt ein spätes eigenes Ergebnis nur dann, wenn der Dialog **dieselbe Aufgabe in der Ansicht** zeigt und das Ergebnis neuer ist (WR-01). Andere Aufgaben und offene Formulare bleiben unberührt.

## Behobene Funde

### CR-01: `toggleSubtask` schreibt ein spätes Ergebnis in den Zustand eines fremden Dialogs

**Geänderte Dateien:** `src/task/dialog.js`, `test/e2e-server/conflict.spec.js`
**Commit:** 16f5a82
**Status:** behoben, menschliche Prüfung empfohlen (Logikfix)
**Umsetzung:**
- Kommt das Ergebnis erst nach Ablösung der Sitzung, zieht `toggleSubtask` nur das Board nach. `state.task` und `state.base` bleiben unverändert. Ab WR-01 übernimmt `adoptLate` das Ergebnis, wenn dieselbe Aufgabe in der Ansicht steht.
- Ein später Fehler kommt über `reportLate` als Toast. Im Fehlerpfad bekommt `renderView(..., s.alive)` die Sitzung mit, und gemeldet wird nur, wenn tatsächlich dieser Dialog gerendert wurde.
- Während die Anfrage läuft, ist die Checkbox per `guard(box, …)` gesperrt. Ein zusätzlicher Klick-Handler unterdrückt weitere Umschaltversuche mit `preventDefault`, sonst stünde die Checkbox im falschen Zustand. Die Checkbox bekommt nach WR-03 aus Iteration 1 keine ARIA-Zustände.
- **Test:** Neuer Server-E2E-Test. A abhaken, PATCH anhalten, Esc, B bearbeiten, freigeben. Bs Formular, Eingaben und Fokus bleiben erhalten, das Speichern trifft B, und A behält Titel und abgehakte Unteraufgabe. Gegenprobe: Mit dem alten `dialog.js` schlägt der Test fehl.

### WR-01: Nach „Verwerfen“ zeigt die Ansicht den alten Stand, das nächste Speichern meldet einen Schein-Konflikt

**Geänderte Dateien:** `src/task/dialog.js`, `test/e2e-server/conflict.spec.js`
**Commit:** 3fa92e5
**Status:** behoben, menschliche Prüfung empfohlen (Logikfix)
**Umsetzung:** Im späten Bearbeitenzweig von `persist` und im späten Erfolg von `toggleSubtask` läuft jetzt `adoptLate(shown)`. Zeigt der Dialog dieselbe Aufgabe in der Ansicht und ist das Ergebnis neuer (`version` größer), wird es mit `renderView` dargestellt. Damit stimmen `state.task` und `state.base` wieder. Der Fokus bleibt auf derselben Aktion, sonst geht er auf „Bearbeiten“. `persist` nutzt jetzt ebenfalls `bindSession`.
**Test:** Neuer Server-E2E-Test. Speichern halten, verwerfen, in der Ansicht bleiben, freigeben. Danach zeigt die Ansicht den neuen Titel samt Toast, der Fokus liegt auf „Bearbeiten“, und erneutes Bearbeiten und Speichern läuft ohne Konflikthinweis durch (200). Gegenprobe: Mit dem Stand nach CR-01 schlägt der Test fehl (alter Titel).
**Entscheidung:** Ist der Nutzer schon wieder im Bearbeiten-Formular derselben Aufgabe, übernehme ich nichts. Das Formular hält seine eigenen Eingaben, und ein stilles Ersetzen der Basis würde sie gegen den eigenen Stand schreiben. Der Konfliktdialog ist dort der ehrlichere Weg.

### WR-02: Ein Fehler nach erfolgreichem Speichern meldet „hat nicht geklappt“

**Geänderte Dateien:** `src/task/dialog.js`
**Commit:** cb7eeab
**Status:** behoben, menschliche Prüfung empfohlen (Logikfix)
**Umsetzung:** `persist` setzt `wrote = true`, sobald `createOnce` oder `update` durchgelaufen ist. Fehler danach landen im `catch` in einem eigenen Zweig. Er zieht das Board nach, meldet „Aufgabe gespeichert.“ und protokolliert den Folgefehler (Speicherfehler über `reportStorageError`). `task.error.late` mit der Aufforderung zum erneuten Anlegen erscheint dort nicht mehr. `board.rerender()` ist in beiden Zweigen mit `.catch(reportStorageError)` abgesichert, und das Nachlesen mit `repo.tasks.get(id).catch(() => null)`. Fehlt der Stand dann, rendert die Ansicht `state.task`.

### WR-03: Kontakte: `retryPending()` wirft und bricht `check()` ab

**Geänderte Dateien:** `src/app/contacts/controller.js`
**Commit:** d842d27
**Umsetzung:** `retryPending()` fängt den Ladefehler ab (`console.error`). `deferred` bleibt gesetzt, und der nächste Check versucht es erneut. Das ist jetzt derselbe Vertrag wie beim Board.

### WR-04: Spalten: Späte Fehler verdrängen einen Hinweis in einem fremden Dialog

**Geänderte Dateien:** `src/board/columns.js`
**Commit:** 0a87855
**Umsetzung:** `fail(e, { late })`. Im späten Pfad von `bindSave.save` und `removeColumn` kommen „gelöscht“, „geändert“ und generische Fehler per Toast. Speicherfehler laufen weiter über `reportStorageError`. Die übrigen Aufrufer (Menüaktionen ohne Dialog) verhalten sich wie bisher.

### WR-05: `reapply()` speichert nach einem `await` ein altes Formular auf die aktuelle Aufgabe

**Geänderte Dateien:** `src/task/dialog.js`
**Commit:** ce18d4e
**Status:** behoben, menschliche Prüfung empfohlen (Logikfix)
**Umsetzung:** Nach dem Lesen prüft `reapply` `alive()`, `form.isConnected` und `openId() === id` und bricht sonst ab. Ein Lesefehler wird nur bei aktiver Sitzung gemeldet. Dieselbe Bindung nutzen jetzt auch `loadCurrent` (kein `conflict.loaded` in einem fremden Dialog), `backToView`, „Bearbeiten“ (`renderEdit` mit `live`), das `onDone` des Verschiebemenüs (id und Sitzung beim Öffnen festgehalten) und der Labels-Abgleich.

### Zusätzlich: JS-Budget board.html

**Geänderte Dateien:** `test/unit/budget.test.mjs`
**Commit:** 791e726
**Umsetzung:** board.html liegt jetzt bei 138177 B gzip (CRLF-Checkout), das alte Budget war 134 KB (137216 B). Ich habe es nach der bisherigen Projektregel (auf ganze KB aufrunden plus 1 KB) auf 136 KB angehoben und das im Kommentar vermerkt. contacts (74946 B) liegt im Budget, alle anderen Seiten unverändert.

## Prüfungen

- `npm run lint`: grün
- `npm run test:unit`: 700/700 grün, mit angehobenem Budget
- `npm run contrast`: 734 Prüfungen, alle AA
- `npm run test:e2e -- <spec> --workers=1`: `task-dialog.spec.js` (13), `contacts.spec.js` (11), `columns.spec.js` (12), `labels.spec.js` (8), `server-notices.spec.js` (8), alle grün
- `npm run test:e2e:server -- conflict.spec.js --workers=1`: 27/27 grün, darunter die neuen Tests für CR-01 und WR-01
- `npm run test:e2e:server -- sync.spec.js --workers=1`: 7/7 grün
- Vollständige E2E-Suiten sind wie vorgegeben nicht gelaufen.

## Historie: Iteration 1

Fünf Funde, alle behoben: CR-01 Sitzungsbindung in `persist` (8eb961d), WR-01 Kontaktfehler alter Sitzungen per Toast (c0973af), WR-02 Nachladen fremder Kontaktänderungen nachholen (8bf3e21), WR-03 keine ARIA-Zustände an Textfeldern in `guard()` (a5c6a3c) und WR-04 Fokus der Spalten-Dialoge nach spätem Ergebnis (cd699cb). Aus Iteration 1 ist eine Frage offen: ob der Toast „Aufgabe gespeichert.“ nach bewusstem Verwerfen gewünscht ist. Sie gilt weiter, siehe IN-09.

---

_Behoben: 2026-12-29_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
