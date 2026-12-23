---
phase: 04-board-tasks-detail
reviewed: 2026-12-23T12:00:00Z
depth: standard
files_reviewed: 14
files_reviewed_list:
  - src/task/image-pipeline.js
  - src/task/attachments.js
  - src/task/object-url-scope.js
  - src/task/lightbox.js
  - src/task/dialog.js
  - src/task/delete-queue.js
  - src/ui/toast.js
  - src/board/controller.js
  - src/board/render.js
  - src/board/card-logic.js
  - src/board/due.js
  - src/pages/board.js
  - tools/csp.mjs
  - src/task/archive.js
findings:
  critical: 2
  warning: 7
  info: 1
  total: 10
status: issues_found
---

# Phase 4: Code-Review-Bericht

**Geprüft:** 2026-12-23
**Tiefe:** standard
**Status:** issues_found

## Zusammenfassung

Geprüft wurden Bild-Pipeline, Anhänge/Lightbox, Task-Dialog, Deferred Delete/Toast, Board-Controller/Renderer sowie die CSP. Positiv: kein `innerHTML`, die Ausgabe läuft durchgehend über `h()`/`textContent`, die CSP erweitert nur um `blob:` (kein `data:`), SVG ist durch Magic-Byte-Sniffing ausgeschlossen, und durch den Re-Encode werden die EXIF-Daten entfernt. Kritisch sind zwei Punkte: Das Undo eines älteren Lösch-Toasts stellt den falschen Task wieder her, und die Lightbox sammelt mit jedem Öffnen Keydown-Listener an, die Object-URLs leaken lassen. Nicht vollständig geprüft wurden die CSS-Dateien, die HTML-Dateien, `form.js` und `archive-logic.js`. Die Tests wurden nur überflogen.

## Critical Issues

### CR-01: Undo eines älteren Lösch-Toasts macht die Löschung des falschen Tasks rückgängig

**Datei:** `src/task/dialog.js:251-255`, `src/task/delete-queue.js:316-328`
**Problem:** Toasts mit Aktion haben keinen Timer (WCAG 2.2.1) und bleiben deshalb stehen. Wird Task B gelöscht, solange der Toast von Task A noch sichtbar ist, dann committet `schedule()` die Löschung von A endgültig, und `pending` zeigt danach auf B. Klickt der Nutzer jetzt im Toast von A auf „Rückgängig“, ruft `deleteQueue.undo()` ohne ID-Prüfung auf und stellt **B** wieder her. A bleibt gelöscht, obwohl der Nutzer genau A zurückholen wollte. Danach wird auch noch `toast.restored` angesagt. Ergebnis: Datenverlust und eine falsche Rückmeldung.
**Fix:**
```js
// delete-queue.js
undo(id) {
  if (!pending || (id && pending.id !== id)) return null;
  ...
}
// dialog.js onAction
if (!board.deleteQueue.undo(task.id)) { toast(t('toast.undoExpired')); return; }
```
Alternativ beim `schedule()` den vorherigen Toast schließen (mit `reason: 'evicted'`), sodass dessen Undo-Button verschwindet.

### CR-02: Lightbox sammelt bei jedem Öffnen Keydown-Listener an und lässt Object-URLs leaken

**Datei:** `src/task/lightbox.js:314-316`
**Problem:** `dialog.addEventListener('keydown', …)` hängt am dauerhaft vorhandenen `#lightbox`-Element und wird nie entfernt. Nur der `close`-Listener ist `{ once: true }`. Ab dem zweiten Öffnen führt jede Pfeiltaste die Closures **aller** früheren Lightboxen aus. Deren `show()` legt neue Object-URLs in einem `scope` an, dessen `revokeAll()` schon gelaufen ist. Diese URLs werden nie widerrufen (Verstoß gegen D-10). Außerdem entstehen doppelte Screenreader-Ansagen mit falschen Positionen.
**Fix:**
```js
const ac = new AbortController();
dialog.addEventListener('keydown', onKey, { signal: ac.signal });
dialog.addEventListener('close', () => { ac.abort(); scope.revokeAll(); ... }, { once: true });
```

## Warnings

### WR-01: Ein fehlgeschlagener Commit in `schedule()` bricht die neue Löschung ab und erzeugt eine unbehandelte Rejection

**Datei:** `src/task/delete-queue.js:316-318`, `src/task/dialog.js:246`
**Problem:** `schedule()` ruft `await this.commit()` auf. Bei einem Konflikt oder Speicherfehler (alles außer NotFound) wird geworfen. In diesem Fall ist der Dialog über `deleteTask()` schon geschlossen, die neue Löschung wird aber nicht vorgemerkt, und der Click-Handler in `dialog.js:263` erzeugt eine unbehandelte Promise-Rejection. Der zuvor ausgeblendete Task taucht ohne Hinweis wieder auf.
**Fix:** In `schedule()` den Commit-Fehler abfangen und melden (`reportStorageError`), dann trotzdem einplanen. In `deleteTask` ein `try/catch` mit Toast ergänzen.

### WR-02: Der Pixel-Check läuft erst nach der vollständigen Dekodierung (Dekompressionsbombe)

**Datei:** `src/task/image-pipeline.js:76-83`
**Problem:** `createImageBitmap(file)` dekodiert das gesamte Bild, bevor `MAX_PIXELS` geprüft wird. Ein kleines PNG/WebP mit z. B. 30000×30000 px passiert das Byte-Limit und belegt beim Dekodieren mehrere GB, bis zum Tab-Crash.
**Fix:** Breite und Höhe vorab aus dem Header lesen (PNG IHDR, Bytes 16–23; JPEG SOFn; WebP VP8/VP8L/VP8X; GIF Bytes 6–9) und vor `createImageBitmap` ablehnen. Alternativ `createImageBitmap(file, { resizeWidth, resizeHeight })` erst nach dem Header-Check nutzen.

### WR-03: Parallele Datei-Auswahlen umgehen `MAX_IMAGES`

**Datei:** `src/task/attachments.js:167-198`
**Problem:** Jedes `change`-Event startet ein eigenes `addFiles`. Weil `pendingCount: 0` übergeben und `items.length` vor dem `await` gelesen wird, können zwei Batches gleichzeitig bei 9 Bildern durch die Prüfung kommen. Dann sind mehr als 10 Anhänge möglich. Zusätzlich löscht `status.replaceChildren()` die Statuszeilen des laufenden Batches.
**Fix:** Das Input während der Verarbeitung deaktivieren (`input.disabled = pending > 0`) oder die Batches in eine Promise-Kette serialisieren. Die Prüfung direkt vor dem `items.push` wiederholen.

### WR-04: Die Fehlermeldung zum Speichern zeigt UUIDs statt Dateinamen

**Datei:** `src/task/attachments.js:210-212`
**Problem:** Wenn ein Löschen fehlschlägt, wird mit `failed.push(rid)` die Anhang-ID gesammelt. `attach.error.save` zeigt dem Nutzer dann eine UUID an. Gleichzeitig bleiben die IDs in `removedIds`, sodass ein erneuter Commit erneut löschen will.
**Fix:** Den Namen mitführen (`removed.push({ id, name })`) und `failed.push(name)`. Erfolgreich verarbeitete IDs aus `removedIds` entfernen.

### WR-05: Browser-Zurück schließt einen geänderten Dialog ohne Nachfrage (Datenverlust)

**Datei:** `src/task/dialog.js:143-148, 298`
**Problem:** `popstate` führt zu `syncFromUrl()`, das `dialog.close()` aufruft bzw. einen anderen Task rendert, ohne `dirty()` zu prüfen. Ungespeicherte Eingaben und frisch verarbeitete Anhänge gehen verloren. Esc und der Schließen-Button fragen dagegen nach.
**Fix:** In `syncFromUrl` bei `dirty()` die alte URL per `history.pushState` wiederherstellen und `askDiscard()` zeigen.

### WR-06: Unbehandelte Rejections in Event-Handlern

**Datei:** `src/task/dialog.js:233, 277, 286, 291-296, 298`
**Problem:** `board.rerender()` (in `toggleSubtask`), `openTask`, `openCreate` und `syncFromUrl` werden ohne `.catch` aufgerufen. Scheitert z. B. `repo.columns.list()`, bekommt der Nutzer keine Rückmeldung, und es entsteht eine unhandled rejection. Wenn `renderView` in `openTask` für einen gelöschten Task `null` statt einer Exception zurückbekommt, führt der Zugriff `task.subtasks` zum Absturz.
**Fix:** Ein zentrales `.catch(reportStorageError)` ergänzen. In `openTask` auf `if (!task)` prüfen.

### WR-07: Ein `quick-add`-Submit nach dem Re-Render läuft auf dem alten, abgehängten Formular

**Datei:** `src/board/controller.js:36-42, 105-120`
**Problem:** `renderOne` erzeugt bei offenem Quick-Add ein neues Formular mit eigenem `busy`-Flag. Läuft durch ein Repo-`change` (`load2`) ein Re-Render, während ein Submit noch wartet, ist das neue Input nicht `readOnly`, und `busy` ist dort `false`. Ein schnelles zweites Enter legt dann einen Duplikat-Task an.
**Fix:** `busy` pro Spalte auf Controller-Ebene führen (`Map<columnId, boolean>`) statt pro Formular-Closure.

## Info

### IN-01: Unbenutzter JSDoc-Parameter

**Datei:** `src/board/controller.js:35`
**Problem:** `@param {string} [selector]` beschreibt einen Parameter, den `renderOne` nicht hat.
**Fix:** Die Zeile entfernen.

---

_Geprüft: 2026-12-23_
_Reviewer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
