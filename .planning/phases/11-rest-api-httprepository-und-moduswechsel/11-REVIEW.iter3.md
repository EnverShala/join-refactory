---
phase: 11-rest-api-httprepository-und-moduswechsel
reviewed: 2026-12-29T00:00:00Z
depth: standard
iteration: 2
files_reviewed: 92
files_reviewed_list:
  - login.html
  - server/app.mjs
  - server/db/pg-engine.mjs
  - server/db/undo-store.mjs
  - server/main.mjs
  - server/middleware/errors.mjs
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
  warning: 2
  info: 11
  total: 13
status: issues_found
---

# Phase 11: Code-Review-Bericht (Re-Review, Iteration 2)

**Geprüft:** 2026-12-29
**Tiefe:** standard
**Geprüfte Dateien:** 92 (Schwerpunkt auf den Fix-Commits c60344d, 78098ec, 749b047, d2d7e4f und 4a09a72 sowie dem Produktionscode, Tests nur kurz)
**Status:** issues_found

## Zusammenfassung

Geprüft wurde, ob die Befunde CR-01 und WR-01 bis WR-04 aus der vorigen Fassung (`11-REVIEW.iter2.md`) korrekt und vollständig behoben sind und ob die Fixes neue Probleme mitbringen.

| Befund | Ergebnis |
|---|---|
| CR-01 `restore-record` | **Behoben.** Die Route wird nur mit `contractRoutes: true` registriert. `server/main.mjs:95` setzt die Option nicht, und in `tools/e2e-server.mjs` bekommt sie nur die lockere Instanz 4175. Ohne die Route gibt es für `POST /api/{entity}/restore-record` keinen anderen Handler, die Antwort ist 404. Die Obergrenze `LIMITS.version = 1e9` greift im Modus `record` und `patch`. Im Frontend ruft niemand `repo.*.restore` auf (`grep`), der Servermodus verliert also keine Funktion. |
| WR-01 Undo-Token einmalig | **Behoben.** `restoreDeleted` läuft in genau einer Readwrite-Transaktion (`repository.js:588`). `consumeUndo` läuft über `inTx` vor dem Commit derselben Transaktion. Bei einem parallelen Einlösen gibt das bedingte `update … where used_at is null` `count = 0` zurück, das wirft `ConflictError`, und `mapPgError` reicht `RepositoryError` unverändert durch. Die Transaktion wird zurückgerollt. Migration 0007 ist rein additiv (nullable Spalte), `snapshot jsonb not null` verträgt `'{}'`. |
| WR-02 Body-Limit vor Sitzung | **Behoben.** Sitzung und Default-deny laufen vor `bodyLimit`. Beide lesen keinen Body. Die öffentlichen Auth-Routen bleiben unter dem 16-KB-Limit. |
| WR-03 Anhangs-Cache | **Teilweise behoben**, siehe WR-02 unten. Der 304-Pfad selbst ist korrekt: Er läuft erst nach der Sitzungsprüfung, prüft die Existenz und vergleicht den ETag schwach, wie RFC 9110 es für `If-None-Match` verlangt. |
| WR-04 Idempotentes Anlegen | **Duplikate werden verhindert.** Dafür bringt der Fix einen neuen Weg mit stillem Datenverlust (WR-01 unten) und einige Randfälle (IN-08, IN-10, IN-11). |

Es gibt keine kritischen Befunde mehr. Zwei Warnungen bleiben offen. Beide stammen direkt aus den Fixes zu WR-03 und WR-04.

## Warnungen

### WR-01: `createOnce` meldet „gespeichert“, verwirft aber Änderungen, die nach dem fehlgeschlagenen ersten Versuch gemacht wurden

**Datei:** `src/data/create-once.js:17-22`, `src/task/dialog.js:298-311`, `src/app/contacts/controller.js:268`

**Problem:** Läuft der erste `create` in den Timeout, ist der Datensatz aber angelegt, bleibt der Dialog offen. Er steht dann weiter im Modus `create` bzw. `editingId === null`. Ändert der Nutzer danach Felder (Titel, Labels, Zuständige, Fälligkeitsdatum, Telefonnummer) und speichert erneut, liefert der Server `409 exists`. `createOnce` gibt dann per `api.get(id)` den **alten** Stand zurück. Der Aufrufer behandelt das als Erfolg: Der Dialog schließt sich, Toast und Ansage melden „gespeichert“, und der Fokus springt auf die Karte. Die neueren Eingaben sind verloren, ohne dass der Nutzer davon erfährt. Der Fix-Bericht nennt das selbst als offenen Punkt. Es widerspricht aber der Projektregel „kein stilles Überschreiben“, die im übrigen Code (`baseVersion`, Konflikthinweise) konsequent umgesetzt ist. Barrierefreiheit verschärft das Problem: Ein Screenreader-Nutzer hört eine Erfolgsmeldung für Daten, die nicht gespeichert sind.

**Fix:** `createOnce` soll melden, dass der Datensatz schon existierte. Der Aufrufer schreibt den aktuellen Formularstand dann als normales versioniertes Update nach:
```js
// create-once.js
export async function createOnce(api, input, id) {
  try {
    return await api.create({ ...input, id });
  } catch (error) {
    if (!isExists(error)) throw error;
    const stored = await api.get(id);
    // Eingaben seit dem ersten Versuch nachziehen; version = gespeicherter Stand, kein Blindüberschreiben
    const { id: _ignored, ...patch } = input;
    return api.update(id, { ...patch, version: stored.version });
  }
}
```
Bei Tasks gehört `columnId` nicht ins Update-Patch (Verschieben läuft über `move`). Ein Unit-Test sollte prüfen, dass der zweite Aufruf mit geänderten Feldern den neuen Stand liefert.

### WR-02: WR-03 nur teilweise behoben, weil `Clear-Site-Data` bei abgelaufener Sitzung nie gesendet wird und `no-cache` die Bytes nach dem Löschen auf der Platte lässt

**Datei:** `server/routes/auth.mjs:127-132`, `server/middleware/session.mjs:4-11`, `server/routes/attachments.mjs:13-18`

**Problem:** Den Header `Clear-Site-Data: "cache"` setzt nur der Handler von `POST /api/auth/logout`. Die Route steht nicht in `PUBLIC_ROUTES`. Ist die Sitzung schon abgelaufen oder ungültig, beantwortet `createDefaultDeny` den Logout mit 401, bevor der Handler läuft, und der Header fehlt. `http-gateway.js:120-123` schluckt diesen 401 bewusst. Genau das ist der typische Fall auf einem geteilten Rechner: Die Sitzung ist abgelaufen, dann klickt jemand auf „Abmelden“ oder schließt einfach den Tab. Bei einem automatischen Sitzungsablauf (`onUnauthenticated`) gibt es gar keinen Server-Aufruf, der den Cache leert. Dazu kommt `Cache-Control: private, no-cache`: Es erlaubt ausdrücklich das Speichern auf der Platte, nur ohne Wiederverwendung ohne Rückfrage. Löscht jemand einen Task oder Anhang, bleiben die Fotos also bis zur Verdrängung im Browser-Cache, und zwar unbegrenzt statt wie bisher ein Jahr. Der Teil „auch nach Löschen und Abmelden“ aus dem ursprünglichen Befund ist damit nur für ein bewusstes Abmelden mit gültiger Sitzung gelöst.

**Fix:** Logout öffentlich machen. Der Handler kommt mit fehlendem oder ungültigem Cookie zurecht, denn `store.delete` liefert dann 0. CSRF greift weiterhin:
```js
// session.mjs
export const PUBLIC_ROUTES = Object.freeze([
  ..., 'POST /api/auth/login',
  // Logout auch mit abgelaufener Sitzung: Cookie löschen und Clear-Site-Data senden
  'POST /api/auth/logout',
]);
```
Zusätzlich gibt es zwei Möglichkeiten. Entweder auf `private, no-store` umstellen: Der ETag-Gewinn ist gering, weil `HttpRepository.attachments.list` die Bytes ohnehin bei jedem Öffnen holt. Oder die Restspeicherung bewusst im Datenschutztext (Phase 13) dokumentieren. Den Logout-Test um den Fall „abgelaufene Sitzung, Header trotzdem gesetzt“ ergänzen.

## Info

### IN-01: Undo-Restore von Anhängen umgeht `UPLOAD_MAX_PER_TASK` (offen aus der vorigen Fassung)

**Datei:** `server/routes/entities.mjs:89-104`, `server/routes/attachments.mjs`
**Problem:** Der Befund gilt unverändert. Der neue `inTx`-Hook in `restoreWithUndo` verbraucht nur den Token und zählt nicht.
**Fix:** Die Anzahlprüfung in denselben `inTx`-Hook aufnehmen (für `attachments` und `tasks`).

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

### IN-06: Jede Task-Löschung kopiert Anhangs-Bytes nach `undo_blobs` (offen, teilweise entschärft)

**Datei:** `server/routes/entities.mjs:70-80`, `server/db/undo-store.mjs`
**Problem:** `consumeUndo` gibt die Bytes beim Einlösen frei. Nicht eingelöste Kopien, und das sind bei Tasks praktisch alle, weil die UI kein Server-Undo für Tasks nutzt, bleiben weiter 24 Stunden liegen.
**Fix:** Wie zuvor: Undo-Kopien nur für Entitäten mit UI-Undo schreiben oder nur auf Anfrage.

### IN-07: Verrutschter JSDoc-Block in `schema.js`, `isIso` verliert seine Typannotation

**Datei:** `src/data/schema.js:97-101`
**Problem:** Der Fix für CR-01 hat `isVersion` zwischen `/** @param {unknown} s */` und `function isIso(s)` eingefügt. Der Kommentar zu `s` hängt jetzt an `isVersion`, das keinen Parameter `s` hat (unter `checkJs` TS8024). `isIso` steht ohne Annotation da und ist damit implizit `any`. Laufzeitwirkung hat das keine, es verstößt aber gegen die JSDoc/`@ts-check`-Konvention des Projekts.
**Fix:** `/** @param {unknown} s */` direkt über `function isIso(s)` verschieben.

### IN-08: `pendingId` fehlt im Sitzungsentwurf, deshalb gibt es nach Timeout und anschließendem Sitzungsablauf doch ein Duplikat

**Datei:** `src/task/dialog.js:203-214`, `:239`, `src/app/contacts/controller.js:154`
**Problem:** Ablauf: Der erste `create` landet auf dem Server, die Antwort kommt aber nicht an. Danach läuft die Sitzung ab, und der Entwurf wird gesichert. Er hat `id: null` (`state.task` ist noch `null`) und kein `pendingId`. Nach der Anmeldung ruft `restoreDraft` `renderEdit(null, …)` auf, und das erzeugt eine **neue** `pendingId`. Speichern legt dann die zweite Aufgabe an. Beim Kontakt-Entwurf ist es genauso.
**Fix:** `pendingId` in den Entwurf aufnehmen (`draft.pendingId`) und beim Wiederherstellen im create-Modus übernehmen, statt `createId()` aufzurufen.

### IN-09: ETag ist nur die Anhangs-id, aber Clients dürfen ids gelöschter Anhänge neu vergeben

**Datei:** `server/routes/attachments.mjs:20-21`, `src/data/schema.js:226` und `:260-262`
**Problem:** `etagOf(id)` setzt voraus, dass sich die Bytes unter einer id nie ändern. Create akzeptiert aber Client-ids, und seit WR-04 ist das sogar der Normalweg. Eine Sperre für ids gelöschter Datensätze gibt es nicht. Lädt jemand unter der id eines gelöschten Anhangs andere Bytes hoch, bekommen Browser mit dem alten Eintrag im Cache weiter 304 und zeigen das alte Bild, während andere Nutzer das neue sehen. Derselbe id-Wiedergebrauch blockiert außerdem das Undo des Löschenden (`CONFLICT exists`). Die Ausnutzbarkeit ist gering, es geht um gezielte Manipulation durch ein angemeldetes Konto.
**Fix:** Den ETag aus Inhalt bzw. Zeitstempel bilden, z. B. `"${id}-${Date.parse(createdAt)}"` oder einen Byte-Hash, statt nur aus der id.

### IN-10: Kontaktdialog kann die eigene, schon angelegte Anlage als „E-Mail vergeben“ melden

**Datei:** `src/app/contacts/controller.js:250-252`
**Problem:** Die Prüfung auf Duplikate schließt nur `editingId` aus. Wurde die Liste nach einem Timeout neu geladen (z. B. über `reloadBehindDialog` oder Change-Events), steht der bereits angelegte Kontakt mit `pendingId` darin. Das erneute Speichern scheitert dann clientseitig mit `emailTaken`, und als Grund wird der eigene Kontakt genannt. Daten gehen dabei nicht verloren, für den Nutzer ist die Meldung aber verwirrend.
**Fix:** `contacts.find((c) => c.id !== editingId && c.id !== pendingId && …)`.

### IN-11: `createOnce` mit fremd gelöschtem Datensatz legt den gelöschten Task neu an

**Datei:** `src/data/create-once.js:21`, `src/task/dialog.js:342-349`
**Problem:** Liefert die Wiederholung `exists`, wurde der Task aber zwischen dem Konflikt und `get` von jemand anderem gelöscht, wirft `get` `NotFoundError` mit `entity: 'tasks'`. Im Dialog greift dann der Zweig `NotFoundError && retry`. `save(form, false)` ruft erneut `createOnce` mit derselben id auf, und weil die id frei ist, wird der fremd gelöschte Task kommentarlos wieder angelegt.
**Fix:** In `createOnce` ein `NOT_FOUND` aus `get` als eigene Meldung weiterreichen (z. B. `ConflictError(…, { reason: 'gone' })`) oder im Dialog den Retry-Zweig auf `err.entity !== 'tasks'` beschränken.

---

_Geprüft: 2026-12-29_
_Reviewer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
