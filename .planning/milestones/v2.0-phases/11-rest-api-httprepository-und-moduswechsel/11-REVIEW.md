---
phase: 11-rest-api-httprepository-und-moduswechsel
reviewed: 2026-12-29T00:00:00Z
depth: standard
iteration: 3
files_reviewed: 93
files_reviewed_list:
  - login.html
  - server/app.mjs
  - server/db/pg-engine.mjs
  - server/db/undo-store.mjs
  - server/main.mjs
  - server/middleware/errors.mjs
  - server/middleware/session.mjs
  - server/migrations/0006_undo.sql
  - server/migrations/0007_undo_used.sql
  - server/routes/attachments.mjs
  - server/routes/auth.mjs
  - server/routes/entities.mjs
  - server/test/app.test.mjs
  - server/test/attachments.db.test.mjs
  - server/test/auth/login.db.test.mjs
  - server/test/contract-http.db.test.mjs
  - server/test/entities.db.test.mjs
  - server/test/errors-mapping.test.mjs
  - server/test/helpers/api.mjs
  - server/test/helpers/pg-repo.mjs
  - server/test/migrate.db.test.mjs
  - server/test/pg-engine.db.test.mjs
  - server/test/undo-store.db.test.mjs
  - server/test/undo.db.test.mjs
  - settings.html
  - src/app/auth/http-gateway.js
  - src/app/auth/local-gateway.js
  - src/app/boot-page.js
  - src/app/contacts/controller.js
  - src/app/default-labels.js
  - src/app/page-repo.js
  - src/app/palette.js
  - src/app/session-expiry.js
  - src/app/shell.js
  - src/app/storage-notice.js
  - src/board/columns.js
  - src/board/controller.js
  - src/board/labels-dialog.js
  - src/board/move-menu.js
  - src/board/move.js
  - src/board/task-queue.js
  - src/data/create-once.js
  - src/data/errors.js
  - src/data/export.js
  - src/data/http-client.js
  - src/data/http-repository.js
  - src/data/open-for-account.js
  - src/data/schema.js
  - src/data/wire.js
  - src/i18n/de.js
  - src/i18n/en.js
  - src/pages/board.js
  - src/pages/contacts.js
  - src/pages/dashboard.js
  - src/pages/login.js
  - src/pages/settings.js
  - src/task/archive-logic.js
  - src/task/archive.js
  - src/task/attachments.js
  - src/task/delete-queue.js
  - src/task/dialog.js
  - src/task/form.js
  - src/ui/notify.js
  - styles/components/auth.css
  - test/contract/http-browser-runner.mjs
  - test/e2e-server/auth-server.spec.js
  - test/e2e-server/contract.spec.js
  - test/e2e-server/helpers.js
  - test/e2e-server/mode.spec.js
  - test/e2e-server/move-conflict.spec.js
  - test/e2e-server/session-expiry.spec.js
  - test/e2e-server/shared-board.spec.js
  - test/e2e/draft-restore.spec.js
  - test/e2e/move-conflict.spec.js
  - test/e2e/server-notices.spec.js
  - test/e2e/settings-daten.spec.js
  - test/unit/auth-gateway.test.mjs
  - test/unit/budget.test.mjs
  - test/unit/create-once.test.mjs
  - test/unit/default-labels.test.mjs
  - test/unit/delete-queue.test.mjs
  - test/unit/http-gateway.test.mjs
  - test/unit/http-repository.test.mjs
  - test/unit/mode-call-sites.test.mjs
  - test/unit/notify.test.mjs
  - test/unit/open-for-account.test.mjs
  - test/unit/schema.test.mjs
  - test/unit/session-expiry.test.mjs
  - test/unit/storage-notice.test.mjs
  - test/unit/task-queue.test.mjs
  - test/unit/wire.test.mjs
  - tools/e2e-server.mjs
  - tools/e2e-teardown.mjs
findings:
  critical: 0
  warning: 1
  info: 9
  total: 10
status: issues_found
---

# Phase 11: Code-Review-Bericht (Re-Review, Iteration 3)

**Geprüft:** 2026-12-29
**Tiefe:** standard
**Geprüfte Dateien:** 93. Schwerpunkt waren die Fix-Commits 4a2faa1, a839f2e, 07e8757 und 27a3d5c und der davon berührte Produktionscode (`create-once.js`, `task/dialog.js`, `contacts/controller.js`, `session.mjs`, `csrf.mjs`, `auth.mjs`, `sessions.mjs`, `attachments.mjs`). Die übrigen Dateien sind seit Iteration 2 unverändert.
**Status:** issues_found

## Zusammenfassung

| Befund (Iteration 2) | Ergebnis |
|---|---|
| WR-01 `createOnce` verwirft spätere Eingaben | **Teilweise behoben.** Eingaben nach dem ersten Versuch gehen jetzt nicht mehr verloren. Der Fix nimmt die Version aber aus dem gerade frisch geladenen Datensatz und nicht aus der eigenen Anlage. Damit überschreibt er fremde Änderungen, die zwischen der angekommenen Anlage und der Wiederholung gemacht wurden, ohne jede Konfliktmeldung. Siehe WR-01 unten. |
| WR-02 Anhangs-Cache / Clear-Site-Data | **Behoben.** `private, no-store` gilt für `/content`, und der ETag/304-Pfad ist vollständig entfernt. Im Client ist kein `If-None-Match` und kein `cache:` mehr übrig (`grep`). `POST /api/auth/logout` ist öffentlich und liefert immer 204 samt `Clear-Site-Data: "cache"`. |
| IN-07 JSDoc `isIso` | **Behoben.** |
| IN-09 ETag aus der id | **Entfällt**, weil es keinen ETag mehr gibt. |

**Sicherheitsprüfung des öffentlichen Logouts** (vom Auftrag ausdrücklich verlangt). Dabei kam kein neuer Befund heraus:
- **CSRF:** `createCsrf` läuft für alle `/api/*` vor Sitzung und Default-deny (`server/app.mjs:65`). Ein Request kommt nur mit `Sec-Fetch-Site: same-origin` durch. Fehlt der Header, muss der Origin-Host auf den Host passen. Außerdem ist `application/json` Pflicht. Ein fremder Origin kann das Opfer also nicht abmelden und dessen Cache nicht leeren. Auch `same-site` (Nachbar-Subdomain) bekommt 403.
- **Fremde Sitzungen löschen:** Der Handler löscht nur den Token aus dem Cookie der Anfrage (`store.delete(cookie.read(c))`, `sessions.mjs:66-70`). Wer einen fremden Token kennt, hat die Sitzung ohnehin schon. Eine Löschung per `user_id` oder über einen Body-Parameter gibt es nicht.
- **Missbrauch/Last:** Tokens mit falschem Format enden ohne DB-Zugriff mit 0. Ein Token mit gültigem Format kostet ein indiziertes `delete`, so viel wie die Sitzungsprüfung bei jeder anderen Route auch. Das 16-KB-Body-Limit für `/api/auth/*` gilt weiter.
- **Ablauf:** Bei einem ungültigen Cookie setzt die Session-Middleware schon `cookie.clear`, der Handler tut es noch einmal. Das ergibt einen doppelten, gleichlautenden `Set-Cookie`-Löschheader. Das ist harmlos. Der Fallback in `http-gateway.js:120-123` (401 schlucken) bleibt für ältere Server unschädlich.

**`no-store`** hat keine Nebenwirkung auf die Funktion: `HttpRepository` holt die Bytes ohnehin bei jedem Öffnen. `withHeaders` in `app.mjs` überschreibt das von der Route gesetzte `cache-control` nicht.

Es gibt keinen kritischen Befund. Eine Warnung bleibt offen. Sie stammt direkt aus dem Fix zu WR-01.

## Warnungen

### WR-01: `createOnce` überschreibt fremde Änderungen ohne Konfliktmeldung, weil die Version aus dem frisch geladenen Datensatz statt aus der eigenen Anlage kommt

**Datei:** `src/data/create-once.js:27-33`, `src/task/dialog.js:300-303`, `src/app/contacts/controller.js:268`, `test/unit/create-once.test.mjs:59-69`

**Problem:** Im `exists`-Zweig lädt `createOnce` den gespeicherten Stand und schreibt den Patch mit `version: stored.version`. Diese Version ist immer die aktuelle, also kann das Update nie mit einem Versionskonflikt scheitern. Ausgenommen ist nur das schmale Rennen zwischen `get` und `update`, das der Fix-Bericht nennt. Das größere Zeitfenster bleibt ungeschützt. Ein Ablauf auf dem geteilten Board:

1. A legt die Aufgabe „X“ an. Die Anlage kommt an (version 1), die Antwort geht verloren. Der Dialog bleibt mit Fehlermeldung offen.
2. Die Karte erscheint bei B über Change-Events. B ändert Titel, Zuständige oder Unteraufgaben (version 2).
3. A klickt erneut auf „Speichern“, mit oder ohne eigene Änderung.
4. `create` liefert `exists`, `get` liefert version 2. Der Vergleich in Zeile 32 erkennt einen Unterschied zum Formular, denn der Stand von B weicht ab. Dann läuft `update(id, { ...formular, version: 2 })`.

Die Änderungen von B sind damit kommentarlos überschrieben. A bekommt „gespeichert“ angesagt, B erfährt nichts. Das ist genau das „stille Überschreiben“, das im Bearbeiten-Modus durch `baseVersion` verhindert wird. Der Unit-Test in Zeile 59-69 schreibt das Verhalten sogar fest (`get` liefert version 7, erwartet wird ein Update mit `version: 7`). Der Kontaktdialog ist genauso betroffen (`createOnce(repo.contacts, data, …)` ohne Basisversion). Das Fenster ist kurz und an einen Timeout gebunden. Der Datenverlust ist aber real und für den Betroffenen nicht sichtbar.

**Fix:** Die Basisversion muss vom Aufrufer kommen. Ohne bekannten Stand ist sie die Version der eigenen Anlage (1). Nach einer gemeldeten Konfliktsituation ist es die dann geladene Version, und erneutes Speichern überschreibt bewusst wie im Bearbeiten-Modus:
```js
// create-once.js
export async function createOnce(api, input, id, { immutable = [], onExists, baseVersion = 1 } = {}) {
  try {
    return await api.create({ ...input, id });
  } catch (error) {
    if (!isExists(error)) throw error;
    const stored = await api.get(id);
    onExists?.(stored);
    const patch = { ...input };
    for (const key of ['id', 'version', ...immutable]) delete patch[key];
    if (Object.keys(patch).every((k) => JSON.stringify(patch[k]) === JSON.stringify(stored?.[k]))) return stored;
    // Basis = eigene Anlage bzw. nach Konflikt der bestätigte Stand; fremde Änderungen ergeben CONFLICT
    return api.update(id, { ...patch, version: baseVersion });
  }
}

// task/dialog.js: Basis setzen, BEVOR onExists state.task überschreibt
const base = state.task?.version ?? 1;
const created = await createOnce(repo.tasks, { ...data, columnId: state.columnId }, state.pendingId ?? createId(), {
  immutable: ['columnId'], baseVersion: base,
  onExists: (stored) => { state.task = stored; },
});
```
Für den Kontaktdialog gilt dasselbe, z. B. mit einer lokalen `pendingBase`, die `saveFailed` nach einem Konflikt auf die neu geladene Version setzt. Den Unit-Test in Zeile 59-69 so umschreiben, dass er einen `ConflictError` erwartet, wenn `stored.version` größer als die Basis ist. Die Vorsicht beim Vergleich „unverändert“ (Zeile 32) bleibt sinnvoll. Unterscheidet sich `stored` nur durch eine fremde Änderung, entsteht mit dem Fix ein Konflikt statt eines Überschreibens.

## Info

### IN-01: Undo-Restore von Anhängen umgeht `UPLOAD_MAX_PER_TASK` (offen)

**Datei:** `server/routes/entities.mjs:89-104`, `server/routes/attachments.mjs`
**Problem:** Unverändert. Der `inTx`-Hook in `restoreWithUndo` verbraucht nur den Token und zählt nicht.
**Fix:** Die Anzahlprüfung in denselben `inTx`-Hook aufnehmen.

### IN-02: Move ohne `version` wird serverseitig akzeptiert (offen)

**Datei:** `server/routes/entities.mjs:164-167`
**Fix:** `if (!Number.isInteger(version)) throw invalid('version', 'required');`

### IN-03: `PUT /api/columns/done-column` ohne `id` liefert 404 statt 422 (offen)

**Datei:** `server/routes/entities.mjs:154-157`
**Fix:** `if (id !== null && typeof id !== 'string') throw invalid('id');`

### IN-04: Unerwartete 500er werden nicht protokolliert (offen)

**Datei:** `server/middleware/errors.mjs:13-18`
**Fix:** Bei Status 500 Route, Methode, `err.name` und `err.code` loggen, ohne Message, Stack und Body.

### IN-05: Fremder Entwurf bleibt nach Login mit anderem Konto im `sessionStorage` (offen)

**Datei:** `src/app/session-expiry.js`, `src/pages/login.js`
**Fix:** Nach erfolgreichem Login einen Entwurf mit `accountId !== account.id` verwerfen.

### IN-06: Jede Task-Löschung kopiert Anhangs-Bytes nach `undo_blobs` (offen)

**Datei:** `server/routes/entities.mjs:70-80`, `server/db/undo-store.mjs`
**Fix:** Undo-Kopien nur für Entitäten mit UI-Undo schreiben.

### IN-08: `pendingId` fehlt im Sitzungsentwurf (offen, teilweise entschärft)

**Datei:** `src/task/dialog.js:203-214`, `src/app/contacts/controller.js:154`
**Problem:** Seit 4a2faa1 trägt der Entwurf die id, sobald eine Wiederholung `exists` gemeldet hat (`onExists` setzt `state.task`). Der ursprüngliche Ablauf ist aber weiter offen: erster `create` kommt an, die Antwort geht verloren, dann läuft die Sitzung ab, bevor erneut gespeichert wird. Der Entwurf hat dann `id: null`, und die Wiederherstellung erzeugt eine neue `pendingId`. Das ergibt ein Duplikat.
**Fix:** `draft.pendingId` sichern und beim Wiederherstellen im create-Modus übernehmen.

### IN-10: Kontaktdialog kann die eigene, schon angelegte Anlage als „E-Mail vergeben“ melden (offen)

**Datei:** `src/app/contacts/controller.js:250-252`
**Fix:** `contacts.find((c) => c.id !== editingId && c.id !== pendingId && …)`.

### IN-11: `createOnce` mit fremd gelöschtem Datensatz legt den gelöschten Task neu an (offen)

**Datei:** `src/data/create-once.js:27`, `src/task/dialog.js:349-357`
**Problem:** Unverändert. Hinzu kommt ein zweiter Eintrittspunkt: Löscht jemand den Datensatz zwischen `get` und dem neuen `update`, wirft `update` `NotFoundError`. Der create-Modus fällt dann in den Zweig `NotFoundError && retry`, und `save(form, false)` legt den Task mit derselben id neu an.
**Fix:** `NOT_FOUND` aus `get`/`update` im `exists`-Zweig als `ConflictError(…, { reason: 'gone' })` weiterreichen oder den Retry-Zweig auf `err.entity !== 'tasks'` beschränken.

---

_Geprüft: 2026-12-29_
_Reviewer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
