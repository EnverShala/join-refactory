---
phase: 12-sync-konflikte-und-fehler-ux
reviewed: 2026-12-29T00:00:00Z
depth: standard
files_reviewed: 51
files_reviewed_list:
  - board.html
  - contacts.html
  - dashboard.html
  - settings.html
  - server/app.mjs
  - server/middleware/session.mjs
  - server/migrations/0008_change_parent.sql
  - server/routes/changes.mjs
  - server/routes/entities.mjs
  - src/app/boot-page.js
  - src/app/contacts/controller.js
  - src/app/page-repo.js
  - src/app/prefs.js
  - src/app/session-expiry.js
  - src/app/storage-notice.js
  - src/app/sync-logic.js
  - src/app/sync-status.js
  - src/app/sync.js
  - src/board/columns.js
  - src/board/controller.js
  - src/board/labels-dialog.js
  - src/board/move.js
  - src/data/create-once.js
  - src/data/errors.js
  - src/data/http-client.js
  - src/data/http-repository.js
  - src/data/poller.js
  - src/i18n/de.js
  - src/i18n/en.js
  - src/pages/board.js
  - src/pages/contacts.js
  - src/pages/dashboard.js
  - src/pages/login.js
  - src/pages/settings.js
  - src/task/archive.js
  - src/task/attachments.js
  - src/task/dialog.js
  - src/ui/busy.js
  - src/ui/modal.js
  - src/ui/notify.js
  - src/ui/toast.js
  - styles/10-tokens.css
  - styles/components/auth.css
  - styles/components/dialog.css
  - styles/components/settings.css
  - styles/components/sync.css
  - styles/components/toast.css
  - styles/index.css
  - tools/contrast-pairs.mjs
  - test/e2e-server/conflict.spec.js
  - test/unit/busy.test.mjs
findings:
  critical: 0
  warning: 3
  info: 14
  total: 17
status: issues_found
---

# Phase 12: Code Review Report

**Reviewed:** 2026-12-29T00:00:00Z
**Depth:** standard
**Files Reviewed:** 51
**Status:** issues_found

## Summary

Dritte Iteration. Seit der Vorfassung haben sich nur `src/task/dialog.js`, `src/board/columns.js`, `src/app/contacts/controller.js`, `test/e2e-server/conflict.spec.js` und `test/unit/budget.test.mjs` geändert (`git diff --stat cd699cb..HEAD`). Alle anderen Dateien sind unverändert, ihre Info-Befunde gelten weiter.

Stand der Fixes aus Iteration 2:
- **CR-01 (`toggleSubtask`):** behoben. Ein spätes Ergebnis zieht nur das Board nach, und der Fehlerpfad meldet nur, wenn `renderView(..., s.alive)` tatsächlich gerendert hat. Die Checkbox ist per `guard` gesperrt, und der Klick-Handler mit `preventDefault` greift auch bei Label-Klick und Leertaste, weil dabei ein synthetischer Klick auf das `input` ausgelöst wird. Neuer Fehlerfall bei gleichzeitigem „Bearbeiten“ derselben Aufgabe siehe WR-03.
- **WR-01 (`adoptLate`):** Der geprüfte Ablauf (verwerfen, Ansicht steht, dann freigeben) funktioniert. Es bleibt aber ein Wettlauf im **aktiven** Zweig, in dem `adoptLate` nicht aufgerufen wird (WR-01 neu). Außerdem setzt `adoptLate` den Fokus um und verwirft stehende Hinweise (WR-02).
- **WR-02 (`wrote`):** korrekt. `ed.commit` wirft nicht (`attachments.js:143-172`), Folgefehler landen im `wrote`-Zweig. Es gibt keinen doppelten Erfolgs-Toast, weil `toast(t('task.saved'))` in allen Erfolgszweigen der letzte Schritt vor `reportAttachments` ist. Ein kleiner Rest steht in IN-11.
- **WR-03 (Kontakte `retryPending`):** behoben.
- **WR-04 (Spalten `fail(e, { late })`):** behoben. Späte Fehler kommen per Toast, `notify()` wird im späten Pfad nicht mehr aufgerufen.
- **WR-05 (`reapply` und weitere Pfade):** behoben für `reapply`, `loadCurrent`, `backToView`, „Bearbeiten“, `onDone` des Verschiebemenüs und den Labels-Abgleich. `openTask`, `openCreate` und `restoreDraft` sind weiterhin nicht gebunden, die Folgen sind aber gering (IN-12).
- Budget: 138177 B entsprechen 134,9 KB. Aufgerundet plus 1 KB ergibt 136 KB, die Anhebung folgt also der Projektregel.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: Der WR-01-Fix ist unvollständig. Läuft `backToView` gleichzeitig, rendert es nach dem Speichern den alten Stand, und `adoptLate` greift nicht

**File:** `src/task/dialog.js:309-315, 482-496`
**Issue:** `adoptLate` läuft nur im Zweig `!alive()` (Zeile 486). Es gibt aber eine Reihenfolge, in der `persist` die Prüfung in Zeile 486 noch als aktiv besteht und trotzdem vom alten Stand überholt wird:
1. Bearbeiten, Speichern (PATCH läuft), dann „Schließen“ → „Verwerfen“. `backToView` liest per GET. Der Server hat das PATCH noch nicht festgeschrieben, also kommt der alte Stand zurück, und `backToView` steckt danach in `renderView` → `Promise.all([columns(), lookups()])`. Das sind drei echte Netzabrufe, `http-repository.js:210-214` cacht nichts und serialisiert nichts (`#run`, Zeile 105).
2. Die PATCH-Antwort kommt. `persist` setzt `state.task = updated` (Zeile 482), wartet auf `board.rerender()`, und `alive()` ist noch true, weil `backToView` noch nicht `frame()` aufgerufen hat. Danach startet `renderView(shown, ..., alive)` und wartet seinerseits auf die Lookups.
3. Die Lookups von `backToView` kommen zuerst zurück, weil sie früher gestartet wurden. `renderView` setzt `state.task`/`state.base` auf den **alten** Stand und ruft `frame()` auf. Damit ist die Sitzung gewechselt.
4. Die Lookups von `persist` kommen zurück, `live()` ist false, und es gilt `rendered === false`. Es folgt nur `toast(t('task.saved'))`, ohne `adoptLate`.

Ergebnis: Das ist genau das Symptom des alten WR-01. Die Ansicht zeigt den alten Titel und gleichzeitig „Aufgabe gespeichert.“. Den eigenen Schreibvorgang filtert der Echo-Filter weg, und nach „Bearbeiten“ meldet das nächste Speichern einen 409 gegen den eigenen Schreibvorgang. Der E2E-Test `WR-01: spätes Speicherergebnis nach "Verwerfen" …` deckt diese Reihenfolge nicht ab, weil er wartet, bis `backToView` fertig gerendert hat (`toBeFocused`), bevor er freigibt.
**Fix:** Auch im aktiven Zweig übernehmen, wenn das eigene Rendern abgelöst wurde:
```js
const rendered = await renderView(shown ?? state.task, undefined, '[data-action="edit-task"]', alive);
if (!rendered) await adoptLate(shown).catch((e) => console.error(e));
toast(t('task.saved'));
reportAttachments(failed, !rendered);
```
`adoptLate` prüft Modus, id und Version selbst, ein Doppelrendern ist deshalb ausgeschlossen.

### WR-02: `adoptLate` verschiebt den Fokus ohne Nutzeraktion auf „Bearbeiten“ und verwirft stehende Hinweise

**File:** `src/task/dialog.js:415-421, 566`
**Issue:** `adoptLate` rendert die Ansicht komplett neu (`frame()` → `replaceChildren`) und bewahrt den Fokus nur, wenn das fokussierte Element ein `data-action` trägt. Sonst landet er auf `[data-action="edit-task"]`. Häufige Ausgangslagen haben aber kein `data-action`:
- Den Dialog wieder öffnen: A abhaken (PATCH läuft), Esc, A wieder öffnen. `renderView` fokussiert `#task-dialog-title` (`h2`, ohne `data-action`). Kommt die Antwort, springt der Fokus ohne Zutun auf „Bearbeiten“, und der Screenreader sagt einen Schalter an, während der Nutzer liest.
- Fokus auf einer Unteraufgaben-Checkbox (`data-subtask-toggle`, ohne `data-action`): Der Nutzer verliert seine Position in der Liste.

Zusätzlich entfernt das Neurendern einen stehenden Hinweis im Dialog, etwa „Aufgabe wurde geändert“ mit der Aktion „Aktuellen Stand laden“ aus `onRemote` oder einen `notify`-Fehler, und zwar ohne Ersatz. Das widerspricht WCAG 3.2.2 und 2.4.3 (Kontextwechsel ohne Nutzeraktion, Fokusreihenfolge), die laut CLAUDE.md verbindlich sind.
**Fix:** Den Fokus anhand eines stabilen Selektors wiederherstellen und, wo das nicht geht, dort lassen, wo er war:
```js
const el = dialog.contains(document.activeElement) ? document.activeElement : null;
const sel = el?.getAttribute('data-action') ? `[data-action="${el.getAttribute('data-action')}"]`
  : el?.getAttribute('data-subtask-toggle') ? `[data-subtask-toggle="${el.getAttribute('data-subtask-toggle')}"]`
  : el?.id ? `#${CSS.escape(el.id)}` : '#task-dialog-title';
```
Steht ein `[data-notice]` im Dialog, die Übernahme auslassen (der Nutzer entscheidet dort selbst) oder den Hinweis nach dem Rendern erneut melden.

### WR-03: „Bearbeiten“ während eines laufenden Unteraufgaben-Umschaltens öffnet ein Formular mit veraltetem Stand. Das Speichern meldet einen fremden Konflikt, und „Erneut anwenden“ nimmt das eigene Abhaken zurück

**File:** `src/task/dialog.js:566, 635`
**Issue:** Bei A eine Unteraufgabe abhaken und sofort „Bearbeiten“ wählen, solange das PATCH läuft. `renderEdit(state.task, …)` baut das Formular aus dem Stand **vor** dem Umschalten (Unteraufgabe nicht erledigt, Version v). Die Antwort trifft dann eine abgelöste Sitzung, und weil `state.mode === 'edit'` ist, übernimmt `adoptLate` bewusst nichts (Zeile 416). Danach:
- Beim Speichern geht das PATCH mit Version v an den Server, der auf v+1 steht. Es kommt ein 409, und `reportConflict` meldet `server.conflict.task` („von jemand anderem geändert“). Die Änderung stammt aber vom Nutzer selbst, der Echo-Filter unterdrückt außerdem jede Fremdmeldung.
- Wählt der Nutzer „Erneut anwenden“, speichert `reapply` das Formular, das die Unteraufgabe noch als offen enthält (`readTaskForm` liest `[data-subtask-done]`). Das **gerade abgehakte Erledigt wird damit still zurückgesetzt**.

Der Fix-Bericht nennt das Nicht-Übernehmen als bewusste Entscheidung. Diese Entscheidung ist richtig, weil eine übernommene Basis den Rückschritt sogar ohne Rückfrage speichern würde. Die Ursache liegt aber darin, dass „Bearbeiten“ nicht auf das laufende Umschalten wartet.
**Fix:** Das laufende Umschalten festhalten und vor dem Wechsel in den Bearbeiten-Modus abwarten:
```js
/** @type {Promise<unknown> | null} */ let pendingToggle = null;
// change-Handler:
if (id) { const p = guard(box, () => toggleSubtask(id, box.checked)); if (p) pendingToggle = p.finally(() => { if (pendingToggle === p) pendingToggle = null; }); }
// edit-task:
const live = bindSession().alive;
await pendingToggle;
await renderEdit(state.task, state.columnId, undefined, state.task, live);
```
`state.task` ist nach erfolgreichem Umschalten aktuell. Dazu einen E2E-Fall: PATCH halten, „Bearbeiten“, freigeben, speichern, dann prüfen, dass kein Konflikthinweis erscheint und die Unteraufgabe erledigt bleibt.

## Info

### IN-01: Bei Reset und „Jetzt aktualisieren“ lädt das Board zweimal komplett

**File:** `src/app/sync.js:154, 249`, `src/board/controller.js:473-475`
**Issue:** Gilt unverändert. Nach `view.reloadAll()` sendet `emitChanges(lookupEntities())` noch `change` für `labels` und `contacts`. Das löst ein zweites `load({ gated: true })` bzw. `applyRemote` aus.
**Fix:** Ein Detail-Flag `lookupOnly: true` mitgeben, das die Controller ignorieren, oder die Ereignisse vor `reloadAll` senden.

### IN-02: „Jetzt aktualisieren“ endet still, wenn ein `wake()` den Abruf ablöst

**File:** `src/data/poller.js:173, 180`, `src/app/sync.js:231-236`, `src/app/sync-status.js:173`
**Issue:** Gilt unverändert. `pollNow()` liefert `false` mit `lastError === null`, und `refreshNow` endet ohne Neuladen und ohne Ansage.
**Fix:** Bei `false` und `lastError === null` einmal erneut `pollNow()` aufrufen.

### IN-03: Neue Retry-After-Zeit bei unverändertem Zustand `rate` erreicht Banner und Sperre nicht

**File:** `src/app/sync.js:62-67`
**Issue:** Gilt unverändert. `if (next === state) return;` verwirft eine neue `wait`.
**Fix:** Auch bei gleichem Zustand ein Ereignis senden, wenn sich `wait` geändert hat.

### IN-04: Backoff ohne Jitter

**File:** `src/data/poller.js:26-28, 151`
**Issue:** Gilt unverändert. Jitter gibt es nur in der Priming-Phase. Der Backoff nach Fehlern läuft bei allen Clients im gleichen Raster.
**Fix:** `backoffDelay(...) + (random() * 2 - 1) * jitterMs`.

### IN-05: Lückenloser Feed hängt implizit am globalen Schreib-Lock, Cursor auf weniger als 10^9 begrenzt

**File:** `server/routes/changes.mjs:9, 40, 57`, `server/db/pg-engine.mjs:272`
**Issue:** Gilt unverändert (`::int`, `SINCE_RE = /^\d{1,9}$/`).
**Fix:** Die Abhängigkeit dokumentieren und testen, außerdem `::bigint` mit bis zu 15 Ziffern.

### IN-06: Eine Sammelansage verdrängt eine eingereihte WIP-Ansage

**File:** `src/ui/announcer.js:23-27`, `src/app/sync.js:179`
**Issue:** Gilt unverändert. `announceQueued` hat nur einen Platz.
**Fix:** Eine kleine FIFO verwenden oder die Texte zusammenführen.

### IN-07: `pendingId` aus dem Task-Entwurf wird nicht validiert

**File:** `src/task/dialog.js:265`
**Issue:** Gilt unverändert: `state.pendingId = draft.pendingId ?? state.pendingId;` ohne `isUuid`.
**Fix:** `state.pendingId = isUuid(draft.pendingId) ? draft.pendingId : state.pendingId;`

### IN-08: E2E-Specs belegen negative Aussagen mit festen Wartezeiten

**File:** `test/e2e-server/sync.spec.js`, `test/e2e-server/sync-busy.spec.js`, `test/e2e-server/sync-errors.spec.js`
**Issue:** Gilt unverändert. Die Aussagen „kein Abruf“ und „kein Tausch“ stützen sich auf `waitForTimeout`.
**Fix:** Vorher auf ein positives Signal warten (`waitForResponse(FEED)`).

### IN-09: Später Erfolgs-Toast nennt die Aufgabe nicht und wirkt im Dialog von B wie Bs Speicherung

**File:** `src/task/dialog.js:462, 488, 503`, `src/app/contacts/controller.js:316`
**Issue:** Gilt weiter und betrifft jetzt auch den neuen `wrote`-Zweig (Zeile 503). Der späte Erfolg sagt nur „Aufgabe gespeichert.“, und zwar in der Toast-Region eines womöglich anderen Dialogs. Die Frage aus dem Fix-Bericht ist weiter offen.
**Fix:** Einen eigenen Schlüssel einführen, etwa `task.savedLate`: „„{title}“ wurde gespeichert.“, und für Kontakte entsprechend.

### IN-10: Kontakte: Restliche Meldungen ohne Sitzungsprüfung

**File:** `src/app/contacts/controller.js:383, 409-411`
**Issue:** Gilt unverändert. `loadCurrent` meldet `NOT_FOUND` per `notify(...)` vor der Prüfung `session !== formSession`, und der `catch` in `saveFailed` ruft `reportFailure` → `notify(t('error.generic'))` ohne Sitzungsbezug auf.
**Fix:** In `loadCurrent` vor der Meldung `if (session !== formSession || !dialog.open) return;` prüfen. In `saveFailed` im `catch` `say()` statt `reportFailure` verwenden.

### IN-11: `wrote`-Zweig bei aktiver Sitzung: Scheitert `renderView`, bleibt das Formular stehen und gilt als ungespeichert

**File:** `src/task/dialog.js:493, 500-504`
**Issue:** Wirft `renderView` im aktiven Bearbeitenzweig, etwa weil die Lookups offline scheitern, meldet der `wrote`-Zweig „Aufgabe gespeichert.“, das Bearbeiten-Formular bleibt aber offen. `state.snapshot` ist noch der Stand vor dem Speichern, `dirty()` ist also true. Beim Schließen fragt der Dialog deshalb „Ungespeicherte Änderungen verwerfen?“, obwohl gespeichert wurde. Die Basis stimmt (Zeile 482), es kommt also nicht zu Datenverlust.
**Fix:** Im `wrote`-Zweig bei `alive()` `state.snapshot = JSON.stringify(readTaskForm(form))` setzen oder auf `renderView(state.task)` zurückfallen.

### IN-12: `openTask`, `openCreate` und `restoreDraft` sind nicht an die Sitzung gebunden

**File:** `src/task/dialog.js:195-214, 216-223, 241-273`
**Issue:** Der Fix-Bericht nennt die Regel „jeder Pfad nach einem `await` prüft `alive()`“, diese drei Pfade halten sie aber nicht ein. Zwei schnelle Klicks auf Karte A und Karte B, bevor der Dialog offen ist: Beide `renderView` laufen, und es gewinnt die zuletzt eintreffende Antwort. Die URL steht dann womöglich auf `?task=B`, während A angezeigt wird. Bearbeiten und Speichern treffen konsistent die angezeigte Aufgabe, Datenverlust gibt es deshalb nicht.
**Fix:** Ein Öffnungs-Token: `const s = bindSession();` vor dem `await`, danach `renderView(task, trigger, undefined, s.alive)`. Für den noch geschlossenen Dialog einen eigenen Zähler `openSeq` verwenden, weil `alive()` `dialog.open` verlangt.

### IN-13: Gesperrte Unteraufgaben-Checkbox gibt keine Rückmeldung

**File:** `src/ui/busy.js:13-14`, `src/task/dialog.js:647-655`
**Issue:** `isTextField` zählt jedes `input` außer `button`, `submit` und `reset` als Textfeld, also auch `checkbox`. Die gesperrte Checkbox erhält deshalb weder `aria-busy` noch `aria-disabled`. Ein Klick wird per `preventDefault` still verworfen, und ein Screenreader-Nutzer erfährt nicht, warum nichts passiert. Der Name `isTextField` passt außerdem nicht mehr zum Verhalten.
**Fix:** `checkbox` und `radio` aus `isTextField` ausnehmen, damit `aria-disabled="true"` gesetzt wird, und die Funktion z. B. in `isTypingField` umbenennen.

### IN-14: Später Fehler einer gelöschten Aufgabe fordert zum erneuten Öffnen auf

**File:** `src/task/dialog.js:403-407, 574, 587`
**Issue:** `reportLate` toastet für jeden Fehlercode `task.error.late` („Öffne die Aufgabe und versuche es noch einmal.“), auch bei `NOT_FOUND`. Dann ist die Aufgabe gelöscht und lässt sich nicht mehr öffnen.
**Fix:** `if (error?.code === 'NOT_FOUND') { toast(t('server.gone.task')); return; }` vor dem generischen Toast.

---

_Reviewed: 2026-12-29T00:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
