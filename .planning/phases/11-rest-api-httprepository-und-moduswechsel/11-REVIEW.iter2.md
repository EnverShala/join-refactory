---
phase: 11-rest-api-httprepository-und-moduswechsel
reviewed: 2026-12-29T00:00:00Z
depth: standard
files_reviewed: 85
files_reviewed_list:
  - login.html
  - server/app.mjs
  - server/db/pg-engine.mjs
  - server/db/undo-store.mjs
  - server/main.mjs
  - server/middleware/errors.mjs
  - server/migrations/0006_undo.sql
  - server/routes/attachments.mjs
  - server/routes/entities.mjs
  - server/test/app.test.mjs
  - server/test/attachments.db.test.mjs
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
  - src/data/errors.js
  - src/data/export.js
  - src/data/http-client.js
  - src/data/http-repository.js
  - src/data/open-for-account.js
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
  - test/unit/default-labels.test.mjs
  - test/unit/delete-queue.test.mjs
  - test/unit/http-gateway.test.mjs
  - test/unit/http-repository.test.mjs
  - test/unit/mode-call-sites.test.mjs
  - test/unit/notify.test.mjs
  - test/unit/open-for-account.test.mjs
  - test/unit/session-expiry.test.mjs
  - test/unit/storage-notice.test.mjs
  - test/unit/task-queue.test.mjs
  - test/unit/wire.test.mjs
  - tools/e2e-server.mjs
  - tools/e2e-teardown.mjs
findings:
  critical: 1
  warning: 4
  info: 6
  total: 11
status: issues_found
---

# Phase 11: Code-Review-Bericht

**Geprüft:** 2026-12-29
**Tiefe:** standard
**Geprüfte Dateien:** 85 (Schwerpunkt Produktionscode, Testdateien nur kurz überflogen)
**Status:** issues_found

## Zusammenfassung

Geprüft wurden die neuen REST-Routen (Entitäten, Sonderrouten, Anhänge, Undo), die Middleware-Kette in `createApp`, das Fehler-Wire-Format, `http-client`/`HttpRepository`, der Moduswechsel (`openRepositoryFor`), der Sitzungsablauf mit Entwurfssicherung sowie die Konflikt- und Queue-Logik im Board.

Vieles ist solide gelöst. Die CSRF-Prüfung ist fail-closed. Das Wire-Format gibt nur Felder aus einer Allowlist heraus. `safeNext` lässt nur Pfade aus der Routenliste zu, damit ist kein Open-Redirect möglich. Anhänge werden über Magic Bytes geprüft und mit `nosniff` und CSP `sandbox` ausgeliefert. Die Anzahlgrenze pro Task wird in derselben Transaktion geprüft. Undo-Einträge sind an den Nutzer gebunden. Im Servermodus gibt es keinen Rückfall auf IndexedDB.

Die Hauptprobleme:

- **Unbenutzte Route `restore-record`:** Sie ist für jeden angemeldeten Nutzer erreichbar und erlaubt, `version` und Zeitstempel frei zu setzen. Damit lassen sich Datensätze dauerhaft blockieren.
- **Undo-Token wird nicht verbraucht:** Ein alter Löschstand lässt sich so später erneut einspielen und überschreibt fremde Änderungen.
- **Body-Puffer vor der Anmeldung:** Bis zu 5 MB werden gepuffert, bevor die Sitzung geprüft ist.
- **Anhänge im Browser-Cache:** Sie liegen ein Jahr lang `immutable` im Cache.
- **Doppelte Anlagen:** Wiederholtes Speichern nach einem Timeout kann Datensätze doppelt anlegen.

## Kritische Befunde

### CR-01: `POST /api/{entity}/restore-record` lässt `version` und Zeitstempel vom Client setzen und macht Datensätze unbearbeitbar

**Datei:** `server/routes/entities.mjs:179-182` (Logik in `src/data/repository.js` `restore`, `validateRecord` in `src/data/schema.js:245-247`)

**Problem:** Die Route reicht den rohen Body an `repo[entity].restore(body)` weiter. `restore` übernimmt über `validateRecord` `id`, `version`, `createdAt`, `updatedAt` und `order` unverändert aus dem Request. Das widerspricht der Phasenentscheidung „Zeitstempel und `version` vergibt ausschließlich der Server“. Die UI nutzt die Route nicht: `grep` findet nur `restoreDeleted`-Aufrufe, `HttpRepository.restore` existiert nur für die Contract-Suite. Erreichbar ist sie trotzdem für jedes Konto.

`version` wird nur auf `>= 1` und Ganzzahl geprüft, eine Obergrenze fehlt. Daraus folgt ein konkreter Sabotagepfad auf dem gemeinsamen Board:

1. Ein Angreifer legt per `restore-record` einen Task mit `version: 2147483647` an (int4-Maximum, wird akzeptiert) und weist ihm alle Labels und Kontakte zu.
2. Jeder spätere Schreibzugriff rechnet `version + 1` und scheitert mit SQLSTATE 22003. Das wird auf 422 `VALIDATION` abgebildet. Betroffen sind Update, Move, das Neu-Nummerieren von Geschwistern, das Löschen eines zugewiesenen Labels oder Kontakts (dabei wird der Task mit `version + 1` geschrieben) und das Löschen einer Spalte mit `moveTasksTo`.
3. Labels, Kontakte und Spalten lassen sich dadurch für alle Nutzer nicht mehr löschen, und die betroffenen Karten in der Spalte lassen sich nicht mehr verschieben, bis jemand direkt in der Datenbank eingreift.

Zusätzlich lässt sich `createdAt`/`updatedAt` beliebig fälschen.

**Fix:** Die Route nur in der Testinstanz registrieren und in Produktion weglassen. Alternativ serverseitig Metafelder überschreiben:
```js
// entities.mjs: nur, wenn ausdrücklich erlaubt (z. B. createApp({ ..., contractRoutes: true }) in tools/e2e-server.mjs / Tests)
if (deps.contractRoutes) {
  app.post(`${base}/restore-record`, async (c) => {
    const body = await readObject(c);
    return write(c, deps, (repo) => repo[entity].restore(body));
  });
}
```
Zusätzlich eine Obergrenze für `version` in `validateRecord`/`normalizePatch` einführen, z. B. `v <= 2_000_000_000`. Den Contract-Fall für HTTP über ein `caps`-Flag nur gegen die lockere Instanz (4175) laufen lassen.

## Warnungen

### WR-01: Undo-Token ist bis zum TTL-Ablauf beliebig oft einlösbar und spielt veraltete Snapshots über fremde Änderungen

**Datei:** `server/routes/entities.mjs:87-95`, `server/db/undo-store.mjs:45-61`

**Problem:** `restoreWithUndo` lädt den Snapshot und stellt ihn wieder her, ohne den Eintrag zu verbrauchen. Geschützt ist nur der Fall, dass der Datensatz gerade existiert (`CONFLICT exists`). Ablauf:

1. A löscht Task T und erhält `undoId` A1.
2. A stellt T wieder her.
3. B bearbeitet T und löscht ihn dann (B erhält B1).
4. A ruft A1 erneut auf. T existiert nicht, also wird der Stand von Schritt 1 eingespielt: alte Felder, alte `version`, alte Anhänge.

Bs Änderungen sind damit stillschweigend verloren, und Bs eigenes Undo B1 scheitert jetzt mit `exists`. A kann außerdem 24 Stunden lang jede Löschung von T durch andere rückgängig machen. Bei Kontakten und Labels werden dabei auch alte Zuweisungen wieder in Tasks eingetragen.

**Fix:** Den Eintrag beim erfolgreichen Restore in derselben Transaktion löschen und den zweiten Aufruf als `CONFLICT exists` beantworten, wie im Vertrag gefordert. Alternativ ein Feld `used_at` markieren. Beispiel mit `inTx`-Hook:
```js
const inTx = async (tx, result, mode) => {
  if (mode !== 'readwrite' || !result) return;
  const r = await tx`delete from undo_log where id = ${undoId} and user_id = ${userId}`;
  if (r.count === 0) throw new ConflictError(entity, id, { reason: 'exists' });
};
const { repo, events } = makeRequestRepo(c, deps, { inTx });
```
Für einen zweiten Aufruf nach verbrauchtem Token gibt es zwei Wege. Entweder `undo_log.used_at` setzen und bei gesetztem Feld `CONFLICT exists` statt 404 liefern. Oder neuere Löschungen desselben `record_id` als Sperre werten (nur der jüngste Undo-Eintrag pro Datensatz ist einlösbar).

### WR-02: Body-Limit puffert vor der Sitzungsprüfung bis zu ca. 5 MB pro Request

**Datei:** `server/app.mjs:63-71`

**Problem:** Die Reihenfolge der Middleware ist CSRF, dann `bodyLimit`, dann Sitzung, dann Default-deny. Hat ein Request kein `Content-Length` (chunked), liest `hono/body-limit` den gesamten Body in einen `Uint8Array`-Puffer, bevor geprüft wird, ob überhaupt eine Sitzung existiert. Bei `/api/attachments` sind das bis zu `uploadLimit + 1024` Byte, bei den Entitätsrouten 256 KB. Die CSRF-Hürde (`Sec-Fetch-Site: same-origin` bzw. `Origin` = `Host`) setzt ein Skript außerhalb des Browsers trivial. Ein nicht angemeldeter Client kann so mit parallelen Verbindungen viele MB Server-RAM binden. Eine Ratenbegrenzung gibt es auf diesen Routen nicht.

**Fix:** Sitzung und Default-deny vor die Body-Limits ziehen. Beide lesen keinen Body:
```js
app.use('/api/*', createCsrf(...));
app.use('/api/*', createSessionMiddleware({ store, cookie }));
app.use('/api/*', createDefaultDeny());
app.use('/api/auth/*', bodyLimit(...));
for (const path of ENTITY_PATHS) app.use(path, bodyLimit(...));
app.use('/api/attachments', bodyLimit(...));
```
Achtung: Signup und Login bleiben öffentlich. Für sie greift weiterhin das kleine 16-KB-Limit.

### WR-03: Anhangs-Bytes werden ein Jahr lang `immutable` im Browser-Cache gehalten, auch nach Löschen und Abmelden

**Datei:** `server/routes/attachments.mjs:12-16`

**Problem:** `Cache-Control: private, max-age=31536000, immutable` legt Fotos, die personenbezogene Daten enthalten können, für ein Jahr auf der Festplatte des Browsers ab. Nach dem Löschen des Tasks („Anhänge vollständig entfernt“) oder nach dem Abmelden auf einem geteilten Rechner bleiben die Bytes lokal lesbar, etwa über DevTools oder den Cache-Ordner. Das Abmelden sendet kein `Clear-Site-Data`. Das passt nicht zur Projektvorgabe „DSGVO-konform, Datensparsamkeit“. Einen Leistungsgewinn bringt der Cache kaum, weil `HttpRepository.attachments.list` die Bytes ohnehin bei jedem Öffnen per `fetch` lädt.

**Fix:** `cache-control: private, no-store` (oder `private, max-age=300` ohne `immutable`). Zusätzlich beim Logout `Clear-Site-Data: "cache"` in der Antwort von `POST /api/auth/logout` setzen.

### WR-04: Nicht idempotente Anlagen erzeugen nach Timeout oder Abbruch beim erneuten Speichern Duplikate

**Datei:** `src/data/http-repository.js:208`, `src/data/http-repository.js:243-249`, `src/task/dialog.js:294` und `:350`, `src/app/contacts/controller.js:264`

**Problem:** `HttpRepository.<entity>.create` schickt die Eingabe ohne `id`, also vergibt der Server die ID. Läuft der Request in den 20-s-Timeout (`http-client.js:48`) oder bricht die Verbindung nach dem Commit ab, meldet der Client `STORAGE_UNAVAILABLE` („Server nicht erreichbar“). Der Task ist aber angelegt. Der Dialog bleibt im Modus `create` (`reportFailure`), und das nächste Speichern legt eine zweite Aufgabe an. Beim Kontaktdialog ist es genauso. Bei Anhängen erzeugt `rec.id ?? this.#uuid()` ebenfalls bei jedem Aufruf eine neue ID. Der Server akzeptiert Client-IDs und antwortet bei einer zweiten Anlage mit `409 exists`, diese Eigenschaft bleibt aber ungenutzt.

**Fix:** Die ID einmal pro Dialogsitzung clientseitig erzeugen und bei Wiederholung mitschicken. `CONFLICT exists` dann als „bereits angelegt“ behandeln, den Datensatz per `get` laden und weitermachen:
```js
// dialog.js, beim Öffnen im create-Modus
state.pendingId ??= crypto.randomUUID();
const created = await repo.tasks.create({ ...data, id: state.pendingId, columnId: state.columnId });
```
Analog für Kontakte und für die Anhangs-Items: die ID beim Hinzufügen des Bildes festlegen.

## Info

### IN-01: Undo-Restore von Anhängen umgeht `UPLOAD_MAX_PER_TASK`

**Datei:** `server/routes/entities.mjs:87-95`, `server/routes/attachments.mjs:54-55`
**Problem:** Die Anzahlgrenze prüft nur die Upload-Route. Ein `POST /api/attachments/:id/restore` (oder das Wiederherstellen eines Tasks mit Anhängen) kann einen Task über das Limit heben, wenn in der Zwischenzeit andere Nutzer Bilder hochgeladen haben.
**Fix:** Denselben Zähl-Hook (`inTx`) auch in `restoreWithUndo` für `attachments` und für `tasks` einhängen.

### IN-02: Move ohne `version` wird serverseitig weiterhin akzeptiert

**Datei:** `server/routes/entities.mjs:156-159`
**Problem:** Laut Entscheidung soll Move immer versioniert laufen. Die Route reicht `version: undefined` durch, und das Repository verschiebt dann ohne Prüfung. Das Frontend schickt die Version jetzt mit. Ältere Clients oder Skripte können Konflikte aber stillschweigend überfahren.
**Fix:** In der Route `if (!Number.isInteger(version)) throw invalid('version', 'required');`.

### IN-03: `PUT /api/columns/done-column` ohne `id` liefert 404 statt 422

**Datei:** `server/routes/entities.mjs:145-148`
**Problem:** Fehlt `id` (`undefined`), greift `assertId`, weil nur `null` ausgenommen ist. Ergebnis ist `NOT_FOUND`, kein Validierungsfehler.
**Fix:** `if (id !== null && typeof id !== 'string') throw invalid('id');`.

### IN-04: Unerwartete 500er werden gar nicht protokolliert

**Datei:** `server/middleware/errors.mjs:13-18`
**Problem:** `onError` bildet jetzt alle Repository- und Postgres-Fehler ab. Programmierfehler werden aber still zu `500 INTERNAL`, ohne jede Serverausgabe. Der DSGVO-Grundsatz „kein `err.message` loggen“ verbietet nicht, Fehlerklasse, `code`, Route und eine Korrelations-ID zu protokollieren. So bleiben Fehler im Betrieb unsichtbar.
**Fix:** Bei `status === 500` `console.error(JSON.stringify({ route: c.req.routePath, method: c.req.method, name: err?.name, code: err?.code }))` ausgeben, ohne Message, Stack und Body.

### IN-05: Entwurf mit personenbezogenen Daten bleibt nach Login mit anderem Konto im `sessionStorage`

**Datei:** `src/app/session-expiry.js:87-96`, `src/pages/login.js:88-92`
**Problem:** Den Entwurf löschen nur `takeDraft` (auf `/board` bzw. `/contacts`), der Gast-Login und das bewusste Abmelden. Meldet sich im selben Tab ein anderes Konto an und besucht den Pfad nicht, bleiben Kontaktdaten oder Task-Texte des vorigen Nutzers bis zum Schließen des Tabs lesbar. `takeDraft` verwirft sie korrekt, aber erst beim Besuch des Pfads.
**Fix:** Nach erfolgreichem Login in `login.js` den Entwurf löschen, wenn `draft.accountId !== account.id`, zum Beispiel über eine Hilfsfunktion `discardForeignDraft(account.id)`.

### IN-06: Jede Task-Löschung kopiert alle Anhangs-Bytes für 24 Stunden nach `undo_blobs`, obwohl die UI dafür kein Server-Undo anbietet

**Datei:** `server/routes/entities.mjs:70-80`, `server/db/undo-store.mjs:23-36`
**Problem:** Die Delete-Queue verzögert das Löschen clientseitig. `restoreDeleted` für Tasks wird im Frontend nie aufgerufen. Trotzdem schreibt jede Task-Löschung bis zu 10 × 5 MB in `undo_blobs`, innerhalb des globalen Schreib-Locks. Das ist Speicher- und Datenhaltung ohne Nutzen und verlängert die Aufbewahrung gelöschter Fotos (Datensparsamkeit). Im Datenschutztext (Phase 13) sollte das mindestens erwähnt werden.
**Fix:** Undo-Kopien nur für Entitäten mit UI-Undo schreiben (aktuell `contacts`). Alternativ auf Anfrage per Query-Flag `?undo=1`.

---

_Geprüft: 2026-12-29_
_Reviewer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
