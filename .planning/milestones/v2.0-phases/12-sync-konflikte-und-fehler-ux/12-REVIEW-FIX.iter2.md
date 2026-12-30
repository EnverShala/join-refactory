---
phase: 12-sync-konflikte-und-fehler-ux
fixed_at: 2026-12-29T00:00:00Z
review_path: .planning/phases/12-sync-konflikte-und-fehler-ux/12-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 12: Bericht zu den Review-Fixes

**Behoben am:** 2026-12-29
**Quelle:** .planning/phases/12-sync-konflikte-und-fehler-ux/12-REVIEW.md
**Iteration:** 1
**Umfang:** critical_warning (CR und WR). Die Info-Funde IN-01 bis IN-08 waren nicht im Umfang.

**Zusammenfassung:**
- Funde im Umfang: 5
- Behoben: 5
- Übersprungen: 0

Gearbeitet wurde laut Vorgabe direkt im Main-Checkout auf `main`, ohne separaten Worktree. Es wurde nicht gepusht.

## Behobene Funde

### CR-01: Spätes Speicherergebnis im Task-Dialog überschreibt fremden Dialogzustand

**Geänderte Dateien:** `src/task/dialog.js`, `src/i18n/de.js`, `src/i18n/en.js`, `test/e2e-server/conflict.spec.js`
**Commit:** 8eb961d
**Status:** behoben, menschliche Prüfung empfohlen (Logikfix)
**Umsetzung:**
- Ein Sitzungszähler `session` (wie `formSession` bei den Kontakten) steigt in `frame()` und beim `close`-Ereignis.
- `persist()` hält Sitzung und Anhang-Editor (`ed`) beim Start fest, ebenso Spalte, `pendingId` und die Aufgaben-id. `alive()` heißt: gleiche Sitzung und Dialog offen.
- Bei abgelöster Sitzung schreibt kein Zweig mehr in `state` (auch `onExists` nicht). Hochgeladen werden nur die Bilder des eigenen Editors an die eigene Aufgabe. Danach wird nur das Board nachgezogen, und „Aufgabe gespeichert.“ kommt als Toast. Es gibt kein `renderView`, kein `closeUi`, keine URL-Änderung und keinen Hinweis im fremden Dialog.
- `renderView()` hat jetzt einen optionalen Parameter `live`. Ist die Sitzung nach den Lookups abgelöst, rendert es nicht und öffnet den Dialog auch nicht wieder (Punkt 4 des Reviews). Es liefert `true` oder `false`.
- Im `catch` landet ein abgelöstes Ergebnis über `reportLate()` als neutraler Toast, ohne Konfliktaktionen. Der Sonderfall Sitzungsablauf und Speicherfehler wird wie bei `reportFailure` behandelt. Die NOT_FOUND-Wiederholung prüft nach den Lookups erneut, damit sie sich nicht an die neue Sitzung bindet.
- Neuer i18n-Schlüssel `task.error.late` in DE und EN, die Schlüsselgleichheit ist geprüft. Er nennt den Titel der betroffenen Aufgabe, damit der Toast nicht wie eine Meldung zur gerade angezeigten Aufgabe wirkt.
- **Tests:** zwei Server-E2E-Tests in `conflict.spec.js`. Das PATCH wird per `page.route` angehalten, dann wird gespeichert, verworfen und geschlossen.
  1. Der Dialog bleibt nach der Antwort zu, ohne `?task=`, mit Toast. Die Aufgabe ist gespeichert.
  2. Danach wird Aufgabe B geöffnet und bearbeitet. Bs Formular, Eingaben, Fokus und URL bleiben. Ein anschließendes Speichern trifft B, und A bleibt unverändert.
  Gegenprobe: Mit dem alten `dialog.js` schlägt Test 1 fehl.
- **Entscheidung:** Ein spätes Ergebnis lädt die Anhänge des eigenen, schon zerstörten Editors trotzdem hoch, wie im Review vorgeschlagen. Die Blobs bleiben nach `destroy()` erhalten, nur die Object-URLs werden widerrufen. Begründung: Die Anfrage zum Speichern lief schon, Aufgabe und Bilder gehören zu derselben Speicheraktion.
- **Bitte prüfen:** ob der Toast „Aufgabe gespeichert.“ nach bewusstem Verwerfen gewünscht ist. Er ist sachlich richtig, weil der Server gespeichert hat.

### WR-01: Kontakte: Fehler aus einer alten Dialogsitzung erscheinen als Hinweis im neuen Dialog

**Geänderte Dateien:** `src/app/contacts/controller.js`
**Commit:** c0973af
**Umsetzung:** `saveFailed` nutzt einen Helfer `say()`. Er meldet nur bei aktueller Sitzung und offenem Dialog per `notify`, sonst per `toast`. Das gilt für „gelöscht“ (Konflikt `gone` und `NOT_FOUND`), „geändert“ (`server.conflict.generic`) und generische Fehler. `reloadBehindDialog()` läuft weiter wie bisher.
**Entscheidung:** Der Review schlug vor, nur ohne offenen Dialog zu toasten. Ich toaste immer, wenn die Sitzung abgelöst ist. Grund: Auch der Erfolgsfall meldet ein spätes Ergebnis schon so (`toast.contactSaved`). Jeder modale Dialog hat eine eigene Toast-Region, damit wird die Meldung angesagt, ohne zum Hinweis des fremden Kontakts zu werden. Ein stilles Verwerfen eines Fehlers wäre schlechter.

### WR-02: Kontakte: Scheitert das Nachladen einer fremden Änderung, geht sie verloren

**Geänderte Dateien:** `src/app/contacts/controller.js`
**Commit:** 8bf3e21
**Status:** behoben, menschliche Prüfung empfohlen (Logikfix)
**Umsetzung:** `applyRemote` setzt bei einem Ladefehler `deferred = true`, wenn die Runde gesperrt war (`gated`) und noch die aktuelle ist. Danach wirft es weiter. `retryPending()` holt den Stand beim nächsten `check()` der Sync-Schicht nach, wie es das Board macht.

### WR-03: Labels-Dialog setzt `aria-disabled`/`aria-busy` auf das Namens-Textfeld

**Geänderte Dateien:** `src/ui/busy.js`, `test/unit/busy.test.mjs`
**Commit:** a5c6a3c
**Umsetzung:** Ich habe die Alternative aus dem Review gewählt. `guard()` sperrt Textfelder (`textarea`, `input` außer `button`/`submit`/`reset`) weiter logisch über `isBusy`, setzt dort aber keine ARIA-Zustände mehr. Gründe: `commit` und `reapply` im Labels-Dialog teilen sich dieselbe Sperre am Namensfeld, und das bleibt so erhalten. Außerdem greift der Schutz zentral für künftige Aufrufer. Ein Unit-Test für Textfeld und Submit-Input ist ergänzt.

### WR-04: Spalten-Dialoge: Spätes Ergebnis nach dem Schließen setzt den Fokus um

**Geänderte Dateien:** `src/board/columns.js`
**Commit:** cd699cb
**Status:** behoben, menschliche Prüfung empfohlen (Fokuslogik)
**Umsetzung:** Neuer Helfer `refocusIfLost(id)`. Er setzt den Fokus nur, wenn `activeElement` fehlt oder `body` ist. `bindSave.save` und `removeColumn` merken sich mit `wasAlive`, ob der Dialog bis zur Antwort offen war. Nur dann wird wie bisher `refocus` aufgerufen, sonst `refocusIfLost`. Das gilt auch für die Fehlerpfade bei geschlossenem Dialog.

## Prüfungen

- `npm run lint`: grün
- `npm run test:unit`: 700/700 grün, `budget.test.mjs` grün, es war keine Budgetanhebung nötig
- `npm run contrast`: 734 Prüfungen, alle AA
- `npm run test:e2e -- <spec> --workers=1`: `task-dialog.spec.js` (13), `contacts.spec.js` (11), `labels.spec.js` (8), `columns.spec.js` (12), `server-notices.spec.js` (8), alle grün
- `npm run test:e2e:server -- conflict.spec.js --workers=1`: 25/25 grün, darunter die zwei neuen CR-01-Tests
- Vollständige E2E-Suiten sind laut Vorgabe nicht gelaufen (Orchestrator).

---

_Behoben: 2026-12-29_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
