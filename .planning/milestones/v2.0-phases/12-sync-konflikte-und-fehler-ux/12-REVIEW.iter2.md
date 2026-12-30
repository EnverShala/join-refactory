---
phase: 12-sync-konflikte-und-fehler-ux
reviewed: 2026-12-29T00:00:00Z
depth: standard
files_reviewed: 49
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
findings:
  critical: 1
  warning: 4
  info: 8
  total: 13
status: issues_found
---

# Phase 12: Code Review Report

**Reviewed:** 2026-12-29T00:00:00Z
**Depth:** standard
**Files Reviewed:** 49 Quelldateien, dazu Stichproben aus `test/` und `server/test/`
**Status:** issues_found

## Summary

Geprüft wurden der neue Änderungs-Feed (`/api/changes`, Migration 0008, Sitzungs-Middleware), Poller, Sync-Schicht und Statusanzeige, die Konfliktpfade in Task-Dialog, Kontakten, Spalten und Labels, Busy-Guard, Dialog-Hinweise und die Toast-Region im Dialog. Dazu kamen die i18n-Wörterbücher (594/594 Schlüssel, gleiche Platzhalter, alle verwendeten `sync.*`-Schlüssel vorhanden) und die HTML/CSS-Änderungen.

Die Feed-Logik ist auf der Serverseite solide. Alle Entitäts-Schreibvorgänge laufen über `PgEngine.tx` unter `pg_advisory_xact_lock(WRITE_LOCK)`, deshalb entspricht die `seq`-Reihenfolge der Commit-Reihenfolge, und der Cursor überspringt keine laufenden Transaktionen. Der Echo-Filter (Hinweis aus 12-01) verhält sich konsistent: Ohne gültigen Header filtert der Lesepfad nichts, und der Schreibpfad vergibt eine zufällige UUID als `by`. Der Client sendet immer eine `crypto.randomUUID()`-Instanz. Die Gate-Lücke beim Mover (Hinweis aus 12-06) ist wirksam geschlossen: `pages/board.js` gibt `isBusy: () => view.mover.isBusy()` an `sync.attach` weiter, und während Geste oder Schreibvorgang erreicht kein fremdes `change`-Ereignis den Mover.

Offen und als BLOCKER eingestuft ist der in 12-07 und 12-12 dokumentierte Fall im Task-Dialog. Ein spätes Speicherergebnis schreibt in den gemeinsamen Dialogzustand, lädt Anhänge mit dem Editor eines anderen Dialogs hoch, schließt fremde Dialoge oder öffnet einen bereits verworfenen Dialog wieder. Damit gehen Eingaben verloren, und Daten landen an der falschen Aufgabe.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Spätes Speicherergebnis im Task-Dialog überschreibt fremden Dialogzustand, lädt Anhänge an die falsche Aufgabe und öffnet verworfene Dialoge wieder

**File:** `src/task/dialog.js:374-419` (zusammen mit `:50-52`, `:100-103`, `:270-281`, `:532-534`)
**Issue:** Seit 12-07 gilt die Sperre nur noch je Button (`guard(buttons, ...)`), und D-13 erlaubt das Schließen während der Anfrage. `persist()` prüft nach keinem `await`, ob es noch dieselbe Dialogsitzung bedient. Der Weg zum Fehler sieht so aus:
1. Aufgabe A wird bearbeitet, „Speichern“ läuft. Danach Schließen, Verwerfen bestätigen (`confirm-discard` → `closeUi()`). Das `close`-Ereignis ruft `teardown()` auf, `editor = null`.
2. Der Nutzer öffnet Aufgabe B im Bearbeiten-Modus und fügt ein Bild hinzu. Der neue `editor` gehört jetzt zu B.
3. Die Antwort für A kommt an:
   - Bearbeiten-Zweig: `state.task = updated` (A) überschreibt den Zustand von B. `commitAttachments(state.task.id)` lädt **Bs neue Bilder an A** hoch (`editor.commit(A.id)`). `renderView(updated)` ersetzt das Formular von B ohne Rückfrage durch die Ansicht von A, und Bs ungespeicherte Eingaben sind verloren.
   - Anlege-Zweig: `state.task = created`, gleicher Fehler bei `commitAttachments`, danach schließt `closeUi()` den Dialog von B.
4. Auch ohne zweite Aufgabe öffnet `renderView()` → `show()` → `openDialog()` den Dialog wieder, den der Nutzer gerade verworfen hat (`if (!dialog.open) openDialog(...)`), und das ohne passende URL.

Weil der Zustand jetzt A trägt, speichert ein anschließendes „Speichern“ im Dialog von B außerdem Bs Formularwerte mit `state.task.id` von A. Das ist stiller Datenverlust bei einer fremden Aufgabe. Ein Test dafür fehlt (12-12, „Offene Punkte“).
**Fix:** Sitzungszähler wie im Kontakt-Controller (`formSession`) einführen und Editor und Ziel beim Start festhalten:
```js
let dialogSession = 0;               // in frame() bzw. beim close-Ereignis erhöhen
// in frame():  dialogSession++;

async function persist(form, retry = true) {
  const session = dialogSession;
  const ed = editor;                 // Editor dieser Sitzung
  const alive = () => session === dialogSession && dialog.open;
  // ...
  const created = await createOnce(/* ... */);
  const failed = ed ? await ed.commit(created.id) : [];
  if (!alive()) { await board.rerender(); toast(t('task.saved')); return; }
  state.task = created; state.base = created.version;
  // ...
  // Bearbeiten-Zweig analog: nach jedem await `if (!alive())` -> nur Board nachziehen, nie renderView/closeUi.
}
```
Im `catch` gilt dasselbe: `reportConflict`, `reportGoneCreate` usw. nur bei `alive()` aufrufen, sonst eine neutrale Meldung per `notify` ohne Konfliktaktionen ausgeben, so wie in `columns.js` (12-09, Abweichung 6).

## Warnings

### WR-01: Kontakte: Fehler aus einer alten Dialogsitzung erscheinen als Hinweis im neu geöffneten Dialog

**File:** `src/app/contacts/controller.js:346-357, 384-394`
**Issue:** `runSave` prüft `session !== formSession` nur im Erfolgsfall. Im Fehlerfall ruft `saveFailed(err, session)` bei `reason === 'gone'` (Zeile 357) und im `else`-Zweig (`server.conflict.generic`) `notify(...)` ohne Sitzungsprüfung auf, ebenso im `NOT_FOUND`-Zweig. `notify` schreibt in den obersten offenen Dialog. Ist inzwischen ein anderer Kontakt geöffnet, steht dort „Kontakt wurde gelöscht“ oder „Daten wurden geändert“, obwohl der angezeigte Kontakt nicht betroffen ist. Zusätzlich wird das Ziel des Hinweises angesagt (role=status/alert).
**Fix:** In `saveFailed` mit `const current = session === formSession && dialog.open;` beginnen. Wenn `!current`, nur `reloadBehindDialog()` ausführen und eine Meldung über den Toast-Kanal geben, zum Beispiel `toast(t('server.gone.contact'))`, solange kein Dialog offen ist. Sonst die Meldung nicht im fremden Dialog zeigen.

### WR-02: Kontakte: Scheitert das Nachladen einer fremden Änderung, geht sie bis zur nächsten Änderung verloren

**File:** `src/app/contacts/controller.js:529-539` (`applyRemote`), `src/app/sync.js:141-157`
**Issue:** Wirft `applyRemote` bei `repo.contacts.list()` einen Fehler (z. B. kurzzeitig offline), bleibt `deferred === false`, und `retryPending()` holt nichts nach. Die Sync-Schicht hat den Puffer zu diesem Zeitpunkt schon geleert (`buffer.take()`), und der Cursor ist weitergerückt. Die Liste bleibt veraltet, bis zufällig eine weitere fremde Kontaktänderung kommt. Das Board setzt in diesem Fall `deferredRemote = true` (`controller.js:422, 500`), die Kontaktseite nicht. Das ist inkonsistent und widerspricht dem Ziel, dass der Feed den Stand lückenlos fortschreibt (12-10, „Offene Punkte“).
**Fix:**
```js
applying = (async () => {
  try {
    const [list, self] = await Promise.all([...]);
    // ...
  } catch (error) {
    if (gated) deferred = true;   // retryPending() holt es im nächsten check() nach
    throw error;
  }
})();
```

### WR-03: Labels-Dialog setzt `aria-disabled`/`aria-busy` auf das Namens-Textfeld

**File:** `src/board/labels-dialog.js:140, 162` (`guard(nameOf(row), ...)`), `src/ui/busy.js:23-25`
**Issue:** `guard` ist für Buttons gebaut und setzt `aria-busy="true"` und `aria-disabled="true"`. Hier dient ein `<input type="text">` als Sperrobjekt. Während der Anfrage kündigen Screenreader das Feld als „nicht verfügbar“ an, obwohl Tippen weiter möglich ist und auch gewollt ist (die Schleife in `commit` vergleicht danach neu). Name, Rolle und Zustand stimmen damit nicht mehr mit dem Verhalten überein (WCAG 4.1.2). Da der Guard beim Blur greift, liegt der Fokus oft schon auf dem nächsten Feld derselben Zeile (Farbwahl). Wer zurückspringt, hört „deaktiviert“.
**Fix:** Die Sperre nicht am DOM-Attribut festmachen, sondern an einem Zustand je Label:
```js
const inflight = new Set();
function commit(label, row) {
  if (inflight.has(label.id)) return;
  inflight.add(label.id);
  (async () => { /* Schleife wie bisher */ })().finally(() => inflight.delete(label.id));
}
```
Alternativ `guard` nur Buttons übergeben, oder in `busy.js` `aria-disabled` nur bei `button`-Elementen setzen.

### WR-04: Spalten-Dialoge: Spätes Ergebnis nach dem Schließen setzt den Fokus um

**File:** `src/board/columns.js:107-121` (`bindSave.save`), `:305-320` (`removeColumn`)
**Issue:** Wird der Umbenennen-, WIP- oder Lösch-Dialog während der Anfrage geschlossen (D-13 erlaubt das), ruft der Erfolgs- und der Fehlerpfad trotzdem `refocus(id)` bzw. `refocus(target ?? ...)` auf. Der Nutzer arbeitet dann vielleicht schon an anderer Stelle, etwa im Quick-Add-Feld oder in der Suche, und der Fokus springt ohne sein Zutun auf das Spaltenmenü (WCAG 3.2.2, keine unerwartete Kontextänderung). `keepFocus` stellt den Fokus beim Schließen schon korrekt wieder her, wenn er auf `body` fällt. Das spätere `refocus` braucht es nur bei offenem Dialog.
**Fix:** `refocus` nur aufrufen, wenn der Dialog bis zur Antwort offen war (`const wasAlive = alive();` vor `dialog.close()`), oder wenn `root.activeElement` noch `body` oder das Spaltenmenü ist.

## Info

### IN-01: Bei Reset und „Jetzt aktualisieren“ lädt das Board zweimal komplett

**File:** `src/app/sync.js:154, 249`, `src/board/controller.js:473-475`
**Issue:** Nach `view.reloadAll()` sendet `emitChanges(lookupEntities())` noch `change`-Ereignisse für `labels` und `contacts`. Der Board-Controller beantwortet beide mit `load({ gated: true })`, also einem zweiten vollständigen Laden. Auf der Kontaktseite löst das ebenso ein zweites `applyRemote` aus. Das ist funktional harmlos, verdoppelt aber Last und Tauschvorgänge (mit Fokus- und Scroll-Wiederherstellung).
**Fix:** Für die Nachschlage-Ereignisse ein Detail-Flag wie `lookupOnly: true` mitgeben, das die Controller ignorieren und nur Toolbar und Filter beachten. Oder die Ereignisse vor `reloadAll` senden, damit sie in denselben `loadP` fallen.

### IN-02: „Jetzt aktualisieren“ endet still, wenn ein `wake()` den Abruf ablöst

**File:** `src/data/poller.js:173, 180`, `src/app/sync.js:231-236`, `src/app/sync-status.js:173`
**Issue:** Kommt während `pollNow()` ein `wake()` (Tab sichtbar, `online`, `pageshow`), liefert `run()` `false` mit `lastError === null`. `refreshNow` beendet sich dann ohne Neuladen und ohne Ansage, `sync-status` sagt bei `shown === 'ok'` nichts. Der Klick bleibt ohne Rückmeldung.
**Fix:** In `refreshNow` bei `false` und `lastError === null` einmal erneut `pollNow()` aufrufen.

### IN-03: Neue Retry-After-Zeit bei unverändertem Zustand `rate` erreicht Banner und Sperre nicht

**File:** `src/app/sync.js:62-67`
**Issue:** `setState` sendet nur bei einem Zustandswechsel ein Ereignis. Ein zweiter 429 mit längerer Wartezeit aktualisiert `retryAfterMs` nicht. Banner und `block()` zeigen bzw. sperren nach der alten Zeit, und der Button wird zu früh wieder freigegeben.
**Fix:** In `setState` auch dann ein Ereignis senden, wenn `next === state` gilt und sich `wait` geändert hat.

### IN-04: Backoff ohne Jitter

**File:** `src/data/poller.js:26-28, 151`
**Issue:** Nach einem Serverausfall wiederholen alle Clients exakt im gleichen Raster (5, 10, 20, 40, 60 s). Das erzeugt synchrone Lastspitzen beim Wiederanlauf.
**Fix:** `backoffDelay(...) + (random() * 2 - 1) * jitterMs`.

### IN-05: Lückenloser Feed hängt implizit am globalen Schreib-Lock

**File:** `server/routes/changes.mjs:36-51`, `server/db/pg-engine.mjs:272`
**Issue:** Der Cursor `max(seq)` überspringt nur deshalb keine noch nicht committeten Zeilen, weil alle Entitäts-Schreibvorgänge unter `pg_advisory_xact_lock(WRITE_LOCK)` laufen. Ein künftiger Schreibpfad außerhalb von `PgEngine.tx`, etwa ein direktes `sql\`update tasks ...\`` in einer Route oder Migration, würde ohne jede Warnung Feed-Lücken erzeugen. Dazu kommt: `::int` und `SINCE_RE = /^\d{1,9}$/` begrenzen den Cursor auf weniger als 10^9. Danach liefert jeder Abruf 422 und der Client bleibt dauerhaft im Zustand `server`.
**Fix:** Die Abhängigkeit im Kommentar von `readFeed` festhalten und mit einem Server-Test prüfen. `::bigint` verwenden und bis zu 15 Ziffern zulassen.

### IN-06: Eine Sammelansage verdrängt eine eingereihte WIP-Ansage

**File:** `src/app/sync.js:179`, `src/board/controller.js:36-38`, `src/ui/announcer.js:23-27`
**Issue:** `announceQueued` hat nur einen Platz. Eine Sync-Sammelansage, die kurz nach einem eigenen Verschieben mit WIP-Flanke eintrifft, überschreibt die WIP-Warnung, und umgekehrt.
**Fix:** Die Warteschlange in `announcer.js` als kleine FIFO führen oder die Texte zusammenführen.

### IN-07: `pendingId` aus dem Task-Entwurf wird nicht validiert

**File:** `src/task/dialog.js:246-249`
**Issue:** Die Kontaktseite prüft `isUuid(draft.pendingId)` (`contacts/controller.js:235`), der Task-Dialog übernimmt den Wert ungeprüft aus `sessionStorage`. Der Server lehnt eine ungültige id zwar ab, der Nutzer bekommt dann aber nur einen generischen Fehler und kein frisches `createId()`.
**Fix:** `state.pendingId = isUuid(draft.pendingId) ? draft.pendingId : state.pendingId;`

### IN-08: E2E-Specs belegen negative Aussagen mit festen Wartezeiten

**File:** `test/e2e-server/sync.spec.js:60, 68, 87, 131`, `test/e2e-server/sync-busy.spec.js:76, 91, 106, 127`, `test/e2e-server/sync-errors.spec.js:70-286`
**Issue:** Aussagen wie „kein Abruf“ oder „kein Tausch“ stützen sich auf `waitForTimeout(1000 bis 7000)`. Auf langsamen CI-Runnern (WebKit) kann der Takt (5 s ± 1 s) knapp außerhalb des Fensters liegen. Die Tests sind dann grün, ohne etwas zu belegen, und die Suite wird spürbar langsamer. In `sync-busy.spec.js` reicht 1 s nach `triggerPoll` womöglich nicht bis zum `setTimeout(0)`-Check samt Abruf.
**Fix:** Vor der negativen Aussage auf ein positives Signal warten, etwa den Abschluss des ausgelösten Feed-Abrufs per `page.waitForResponse(FEED)` oder ein Ereignis `success` an `window.joinSync`. Erst danach den unveränderten Zustand prüfen.

---

_Reviewed: 2026-12-29T00:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
