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
  critical: 1
  warning: 5
  info: 10
  total: 16
status: issues_found
---

# Phase 12: Code Review Report

**Reviewed:** 2026-12-29T00:00:00Z
**Depth:** standard
**Files Reviewed:** 51
**Status:** issues_found

## Summary

Dies ist die zweite Iteration. Geprüft wurden die Fix-Commits 8eb961d (CR-01), c0973af (WR-01), 8bf3e21 (WR-02), a5c6a3c (WR-03) und cd699cb (WR-04) im Kontext der vollständigen Dateien. Außerhalb dieser fünf Commits hat sich seit der Vorfassung nichts geändert (`git diff --stat`: nur `dialog.js`, `contacts/controller.js`, `columns.js`, `busy.js`, i18n und zwei Tests). Die Befunde IN-01 bis IN-08 gelten deshalb unverändert weiter.

Stand der Fixes:
- **CR-01 (persist):** Die gemeldeten Wege sind geschlossen. Zustand, Anhang-Editor, URL und fremde Dialoge bleiben bei einer abgelösten Sitzung unberührt, und `renderView` öffnet keinen verworfenen Dialog mehr. Der Fix bringt aber zwei neue Fehler mit (WR-01, WR-02). Dasselbe Fehlermuster steckt außerdem ungeschützt in `toggleSubtask` (neuer CR-01) und in `reapply` (WR-05).
- **WR-01 (Kontakte):** behoben. `say()` leitet abgelöste Meldungen auf den Toast um. Ein Rest an Stellen ohne Sitzungsprüfung steht in IN-10.
- **WR-02 (Kontakte):** Der Stand wird jetzt nachgeholt. `retryPending()` wirft den Ladefehler aber weiter und bricht damit `check()` der Sync-Schicht vor `tryApply()`/`present()` ab (WR-03).
- **WR-03 (busy.js):** behoben, Unit-Test vorhanden.
- **WR-04 (Spalten-Fokus):** behoben. Der späte Fehlerpfad meldet aber weiter per `notify()` in den obersten fremden Dialog und verdrängt dort einen stehenden Hinweis (WR-04 neu).

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: `toggleSubtask` schreibt ein spätes Ergebnis in den Zustand eines fremden Dialogs, danach speichert B seine Eingaben auf Aufgabe A

**File:** `src/task/dialog.js:505-541`
**Issue:** Das Muster aus dem alten CR-01 ist nur in `persist()` behoben. `toggleSubtask` hat weder eine Sperre noch eine Sitzungsprüfung. Bei 409 macht es drei Anfragen hintereinander (update, get, update), das Zeitfenster ist also groß.
1. In der Ansicht von Aufgabe A eine Unteraufgabe abhaken. Während die Anfrage läuft, Esc drücken (die Ansicht ist nicht dirty, der Dialog schließt sofort), Aufgabe B öffnen und „Bearbeiten“ wählen.
2. Die Antwort kommt an: `state.task = fresh` (A) und `state.base = fresh.version` (Zeilen 518-519) überschreiben den Zustand des Formulars von B.
3. Speichern im Dialog von B nimmt `const id = state.task.id` (Zeile 443), also A, mit der passenden Version von A. Das PATCH geht ohne Konflikt durch, und **Bs Formularwerte überschreiben Aufgabe A**. Das ist stiller Datenverlust.

Der Fehlerpfad ist ebenso kaputt. `renderView(...)` (Zeile 533) ersetzt das Formular von B ohne Rückfrage durch die Ansicht von A, oder es öffnet über `show()` → `openDialog()` den schon geschlossenen Dialog wieder. Danach meldet `reportGoneTask`/`notify` in diesen Dialog. Auch ohne zweite Aufgabe reicht ein Klick auf „Bearbeiten“ bei A während der Anfrage: Der Fehlerpfad verwirft dann die Eingaben im Formular von A.
**Fix:** Dieselbe Sitzungsbindung wie in `persist()` verwenden:
```js
async function toggleSubtask(id, value) {
  const mine = session;
  const alive = () => mine === session && dialog.open;
  let task = state.task;
  try {
    // ... update/get wie bisher ...
    const fresh = updated ?? await repo.tasks.get(task.id);
    board.rerender().catch(reportStorageError);
    if (!alive()) return;               // nur das Board nachziehen
    state.task = fresh; state.base = fresh.version;
    // progress/announce
  } catch (error) {
    if (!alive()) { reportLate(error, task.title); return; }
    // ... bisheriger Fehlerpfad, renderView(..., alive) übergeben
  }
}
```
Zusätzlich die Checkbox per `guard(box, ...)` sperren, damit kein zweites Umschalten derselben Unteraufgabe parallel läuft.

## Warnings

### WR-01: Regression durch den CR-01-Fix: Nach „Verwerfen“ zurück in der Ansicht zeigt der Dialog den alten Stand, und das nächste Speichern meldet einen Schein-Konflikt

**File:** `src/task/dialog.js:297-301, 443-454, 581`
**Issue:** Im Bearbeiten-Modus läuft „Speichern“. Der Nutzer bestätigt dann „Verwerfen“, und `confirm-discard` → `backToView()` → `renderView()` → `frame()` erhöht `session`, der Dialog bleibt aber offen und zeigt dieselbe Aufgabe. `backToView` liest den Stand, solange das PATCH noch läuft, also den alten. Kommt die Antwort, gilt `alive()` als false. Es folgt nur `toast('Aufgabe gespeichert.')`, ohne `renderView(updated)` und ohne `state.base = updated.version`. Dadurch:
- Die Ansicht zeigt den alten Titel und gleichzeitig „Aufgabe gespeichert.“. Das widerspricht sich.
- Den eigenen Schreibvorgang filtert der Echo-Filter aus dem Feed, deshalb meldet `onRemote` nichts. Der veraltete Stand bleibt also stehen.
- „Bearbeiten“ → `renderEdit(state.task)` übernimmt die alte Version als Basis. Das nächste Speichern läuft in einen 409 gegen den eigenen Schreibvorgang (D-10-Konfliktdialog ohne fremde Änderung).

Vor dem Fix hat `renderView(updated)` diesen Fall richtig behandelt. Der E2E-Test `saveThenDiscard` geht genau durch diesen Zustand (`edit-task` sichtbar), schließt den Dialog aber vor `release()` und deckt den Fall deshalb nicht ab.
**Fix:** „Abgelöst“ und „anderer Inhalt“ unterscheiden. Zeigt der Dialog nach dem Ergebnis dieselbe Aufgabe in der Ansicht, das Ergebnis übernehmen:
```js
if (!alive()) {
  if (dialog.open && state.mode === 'view' && state.task?.id === id && updated) {
    await renderView(updated, undefined, '[data-action="edit-task"]');
  }
  toast(t('task.saved')); reportAttachments(failed, true); return;
}
```
Dazu einen E2E-Fall: halten, verwerfen, in der Ansicht bleiben, freigeben. Danach prüfen, dass der neue Titel angezeigt wird und dass Bearbeiten und Speichern ohne Konflikt durchgehen.

### WR-02: Regression: Ein Fehler nach erfolgreichem Speichern meldet „Speicherung hat nicht geklappt“, und erneutes Anlegen erzeugt ein Duplikat

**File:** `src/task/dialog.js:431-433, 447-449, 463-464, 384-388`
**Issue:** Der `catch` prüft zuerst `!alive()` und ruft dann `reportLate()` auf, das `task.error.late` toastet („… hat nicht geklappt. Öffne die Aufgabe und versuche es noch einmal.“). Diesen Zweig erreichen aber auch Fehler, die erst **nach** dem erfolgreichen Schreiben auftreten:
- Anlegen, Sitzung aktiv: `closeUi()` (Zeile 432) erhöht über das `close`-Ereignis `session`. Wirft danach `await board.rerender()` (Zeile 433), etwa weil `fetchAll` offline scheitert, landet der Fehler bei `reportLate`. Die Aufgabe ist angelegt, `pendingId` ist mit dem Dialog verloren, und wer der Meldung folgt und neu anlegt, erzeugt eine zweite Aufgabe.
- Bearbeiten, Sitzung abgelöst: `await repo.tasks.get(id)` (Zeile 448) und `await board.rerender()` (Zeile 449) laufen ohne `.catch` vor der `alive()`-Prüfung. Scheitern sie, kommt dieselbe falsche Fehlermeldung, obwohl das PATCH durchging.
Im späten Anlegezweig (Zeile 426) ist `rerender` korrekt mit `.catch(reportStorageError)` abgesichert, im Bearbeitenzweig nicht.
**Fix:** Nach dem erfolgreichen Schreiben gehören Folgefehler nicht mehr in den Speicher-`catch`:
```js
let wrote = false;
// nach createOnce bzw. update:
wrote = true;
// ...
await board.rerender().catch(reportStorageError);   // in beiden Zweigen
const shown = updated ?? await repo.tasks.get(id).catch(() => null);
// im catch:
if (!alive()) { if (wrote) board.rerender().catch(reportStorageError); else reportLate(error, data.title); }
```

### WR-03: Kontakte: `retryPending()` wirft und bricht `check()` vor `tryApply()` und `present()` ab

**File:** `src/app/contacts/controller.js:533-540, 623-625`, `src/app/sync.js:183-193`
**Issue:** Seit dem WR-02-Fix bleibt `deferred = true` nach einem Ladefehler. `retryPending()` ruft dann `await applyRemote(true)` auf und gibt die Ablehnung weiter. In `check()` steht `await view.retryPending?.()` vor `tryApply()` und `present()` im selben `try`. Solange das Nachladen scheitert, etwa bei einem dauerhaften 500 auf `/api/contacts`, bricht jeder Check vorzeitig ab. Ein gepufferter Reset (`batch.reset` → `reloadAll`) wird nicht ausgeführt, und Hervorhebung und Sammelansage fallen weg. Der Board-Controller fängt denselben Fall in `load()` ab (`deferredRemote = true; return;`, `controller.js:422`), sein `retryPending` wirft also nie. Die Verträge der beiden Views passen nicht zusammen.
**Fix:**
```js
async function retryPending() {
  // deferred bleibt bei einem Fehler gesetzt; der nächste Check versucht es erneut.
  if (deferred) await applyRemote(true).catch((error) => console.error(error));
}
```

### WR-04: Spalten: Späte Fehler melden per `notify()` im fremden Dialog und verdrängen dort einen stehenden Konflikthinweis

**File:** `src/board/columns.js:33-39, 119, 321`, `src/ui/notify.js:88-91`
**Issue:** Ein spätes Ergebnis (Dialog geschlossen oder neu befüllt) ruft `fail(e)` auf, und das meldet über `notify()`. `notify` schreibt in den obersten offenen modalen Dialog, also etwa in den inzwischen geöffneten Task-Dialog oder den WIP-Dialog einer anderen Spalte. `showInDialog` ruft vorher `clearDialogNotice(dialog)` auf und **entfernt dabei einen dort stehenden Server-Hinweis** mitsamt seinen Aktionen „Erneut anwenden“ und „Aktuellen Stand laden“. Der Nutzer verliert die Konfliktwahl in einem Dialog, der mit der Spalte nichts zu tun hat, und hört stattdessen „Daten wurden geändert“ oder „Spalte gelöscht“. Für Kontakte (WR-01) und den Task-Dialog (`reportLate`) wurde das auf den Toast umgestellt, hier nicht.
**Fix:** Im späten Pfad den Toast-Kanal nutzen, so wie bei `say()` in den Kontakten:
```js
async function fail(e, { late = false } = {}) {
  if (e?.code === 'UNAUTHENTICATED') return;
  const say = late ? toast : notify;
  if (e?.code === 'NOT_FOUND') say(t('server.gone.column'));
  else if (e?.code === 'CONFLICT') say(t('server.conflict.generic'));
  else if (!reportStorageError(e)) say(t('column.error.save'));
  await controller.reload();
}
// Aufrufe: if (!alive()) { await fail(e, { late: true }); refocusIfLost(id); }
```

### WR-05: Task-Dialog `reapply()` speichert nach einem `await` ohne Sitzungsprüfung ein altes Formular auf die aktuelle Aufgabe

**File:** `src/task/dialog.js:352-363`
**Issue:** `reapply` hält `form` und `id` beim Start fest. Ist `conflictVersion` keine Zahl, wartet es auf `repo.tasks.get(id)`. Danach setzt es ohne Prüfung `state.base = target` und ruft `save(form)` auf. Wurde der Dialog inzwischen neu aufgebaut (geschlossen und B geöffnet), erfasst `persist(form)` die **neue** Sitzung, liest die Werte aus dem abgehängten Formular von A und schreibt sie mit `state.task.id` von B und der Version von A. Ergebnis: Daten von A landen auf B, oder es kommt ein Schein-Konflikt. `contacts/controller.js:398` hat für denselben Ablauf die Prüfung `session !== formSession || !dialog.open`. Hier fehlt sie.
**Fix:**
```js
const mine = session;
// ... nach dem await:
if (mine !== session || !dialog.open || !form.isConnected || openId() !== id) return;
state.base = target;
await save(form);
```

## Info

### IN-01: Bei Reset und „Jetzt aktualisieren“ lädt das Board zweimal komplett

**File:** `src/app/sync.js:154, 249`, `src/board/controller.js:473-475`
**Issue:** Gilt unverändert. Nach `view.reloadAll()` sendet `emitChanges(lookupEntities())` noch `change` für `labels` und `contacts`. Das löst auf dem Board ein zweites `load({ gated: true })` aus und auf der Kontaktseite ein zweites `applyRemote`.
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
**Issue:** Gilt unverändert. Jitter gibt es nur in der Priming-Phase (`jittered()`, Zeile 82). Der Backoff nach Fehlern läuft bei allen Clients im gleichen Raster.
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

**File:** `src/task/dialog.js:253`
**Issue:** Gilt unverändert: `state.pendingId = draft.pendingId ?? state.pendingId;` ohne `isUuid`.
**Fix:** `state.pendingId = isUuid(draft.pendingId) ? draft.pendingId : state.pendingId;`

### IN-08: E2E-Specs belegen negative Aussagen mit festen Wartezeiten

**File:** `test/e2e-server/sync.spec.js`, `test/e2e-server/sync-busy.spec.js`, `test/e2e-server/sync-errors.spec.js`
**Issue:** Gilt unverändert. Die Aussagen „kein Abruf“ und „kein Tausch“ stützen sich auf `waitForTimeout`.
**Fix:** Vorher auf ein positives Signal warten (`waitForResponse(FEED)`).

### IN-09: Später Erfolgs-Toast nennt die Aufgabe nicht und wirkt im Dialog von B wie Bs Speicherung

**File:** `src/task/dialog.js:427, 451`, `src/app/contacts/controller.js:316`
**Issue:** Der späte Fehler-Toast nennt den Titel (`task.error.late`), damit er nicht zur angezeigten Aufgabe zu gehören scheint. Der späte Erfolg sagt dagegen nur „Aufgabe gespeichert.“, und zwar in der Toast-Region des Dialogs von B, in dem nichts gespeichert wurde. Der E2E-Test legt genau dieses Verhalten fest. Bei den Kontakten ist es mit `toast.contactSaved` genauso. Der Fix-Bericht hat das schon als offene Frage notiert.
**Fix:** Einen eigenen Schlüssel einführen, etwa `task.savedLate`: „„{title}“ wurde gespeichert.“, und für Kontakte entsprechend.

### IN-10: Kontakte: Restliche Meldungen ohne Sitzungsprüfung

**File:** `src/app/contacts/controller.js:383, 411-412, 424-426`
**Issue:** `loadCurrent` meldet nach dem `await` bei `NOT_FOUND` per `notify(...)`, ohne `session === formSession` zu prüfen. Der `catch` in `saveFailed` ruft `reportFailure` → `notify(t('error.generic'))` ebenfalls ohne Sitzungsbezug auf. Beides kann wie im alten WR-01 im Dialog eines anderen Kontakts landen. Die Fenster sind kleiner (eine einzelne GET-Anfrage bzw. ein Fehler in `reloadBehindDialog`).
**Fix:** In `loadCurrent` vor der Meldung `if (session !== formSession || !dialog.open) return;` prüfen. In `saveFailed` statt `reportFailure` im `catch` `say()` verwenden.

---

_Reviewed: 2026-12-29T00:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
