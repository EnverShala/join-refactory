# Phase 11: REST-API, HttpRepository und Moduswechsel - Pattern Map

**Erstellt:** 2026-12-29
**Analysierte Dateien:** 37 (neu: 18, geändert: 19 Gruppen)
**Mit Analog:** 35 von 37

Zeilenangaben beziehen sich auf den Stand von Commit `8fb4313`.

## Dateiklassifikation

### Neue Dateien

| Neue Datei | Rolle | Datenfluss | Nächstes Analog | Güte |
|---|---|---|---|---|
| `src/data/wire.js` | utility | transform | `server/db/pg-errors.mjs`, `src/data/errors.js` | role-match |
| `src/data/http-client.js` | service | request-response | `src/app/auth/http-gateway.js` (`request`), `server-mode.js` (Timeout) | exact |
| `src/data/http-repository.js` | store | CRUD | `src/data/repository.js` (Oberfläche) | role-match |
| `src/data/open-for-account.js` | utility | request-response | `src/data/index.js` (`openRepository`) | role-match |
| `server/routes/entities.mjs` | route | CRUD | `server/routes/auth.mjs` | role-match |
| `server/routes/attachments.mjs` | route | file-I/O | `server/routes/auth.mjs`, `bodyLimit` in `server/app.mjs` | role-match |
| `server/routes/undo.mjs` | service | CRUD | `server/auth/sessions.mjs` (SQL-Store mit TTL und Purge) | role-match |
| `server/migrations/0006_undo.sql` | migration | CRUD | `server/migrations/0005_auth.sql`, `0002_entities.sql` | exact |
| `src/app/session-expiry.js` | utility | event-driven | `src/app/auth/session.js` (Storage in try/catch), `boot-page.js` (Flash) | partial |
| `src/ui/notify.js` | utility | event-driven | `src/app/storage-notice.js`, `src/ui/announcer.js` | role-match |
| `server/test/contract-http.db.test.mjs` | test | request-response | `server/test/contract-pg.test.mjs` | exact |
| `server/test/undo.db.test.mjs`, `attachments.db.test.mjs` | test | CRUD / file-I/O | `server/test/auth/signup.db.test.mjs` | exact |
| `server/test/helpers/` (angemeldeter `fetchImpl`) | test | request-response | `server/test/helpers/auth.mjs` | exact |
| `test/unit/wire.test.mjs`, `open-for-account.test.mjs` | test | transform | `test/unit/http-gateway.test.mjs` | role-match |
| `test/e2e-server/{contract,shared-board,move-conflict,mode,session-expiry}.spec.js` | test | request-response | `test/e2e-server/auth-server.spec.js`; für `contract` zusätzlich `test/contract/browser-runner.mjs` | exact |
| Contract-Server (Port 4175) in `tools/` | config | request-response | `tools/e2e-server.mjs`, `tools/e2e-teardown.mjs` | exact |

### Geänderte Dateien

| Datei | Rolle | Änderung |
|---|---|---|
| `server/app.mjs` | config | `verifyImage`, `metaKeys`, Header nur setzen wenn fehlend, CSRF-Ausnahme, Routen registrieren |
| `server/db/pg-engine.mjs` | service | `inTx`-Hook |
| `server/main.mjs` | config | Undo-Purge |
| `server/test/helpers/pg-repo.mjs`, `migrate.db.test.mjs` | test | `undo_log`, `undo_blobs` |
| `src/data/export.js` | utility | `magicMatches` exportieren |
| `src/app/auth/http-gateway.js` | service | `mode: 'server'`, Seed entfernen, 401-Handler |
| `src/app/auth/local-gateway.js` | service | Registry lazy, `seedLocalAccount` entfernen |
| `src/app/boot-page.js` | provider | 401-Fluss, `reason=expired`, `onReady` in `try` |
| `src/app/storage-notice.js` | utility | `remote`-Zweig |
| `src/pages/{board,contacts,dashboard,settings}.js`, `src/app/palette.js` | component | `openRepositoryFor` |
| `src/pages/login.js`, `login.html`, `settings.html` | component | Sitzungshinweis, `#daten` startet `hidden` |
| `src/board/{move,move-menu,controller,columns,labels-dialog}.js` | component | `version`, Kette je Task, Fehlerzweige |
| `src/task/{dialog,archive,delete-queue,attachments}.js` | component | Fehlerzweige, Entwurf, `keepalive`-Pfad |
| `src/app/contacts/controller.js` | component | Basis-`version`, `busy`, Dialog bei 409 offen lassen |
| `src/i18n/de.js`, `en.js` | config | Schlüssel aus UI-SPEC |
| `src/app/data-actions.js` / `data-settings.js` | service | im Servermodus nicht aufrufen (kein Code nötig, wenn `initDataSettings` entfällt) |
| `tools/e2e-server.mjs`, `tools/e2e-teardown.mjs` | config | zweiter Server, beide DBs löschen |
| `test/unit/{delete-queue,http-gateway,auth-gateway,budget}.test.mjs` | test | anpassen |

## Pattern-Zuweisungen

### `server/routes/entities.mjs` und `attachments.mjs` (route)

**Analog:** `server/routes/auth.mjs`

**Imports und Registrierung** (Zeilen 1-15):
```js
import { apiError, readJson } from '../middleware/errors.mjs';
const isObj = (b) => b !== null && typeof b === 'object' && !Array.isArray(b);

/** @param {any} app @param {any} deps */
export function registerAuthRoutes(app, { sql, config, store, cookie, hasher, limiter, limits, getIp }) {
```
Neue Funktionen heißen analog `registerEntityRoutes(app, app.deps)`.

**Handler-Muster** (Zeilen 135-140):
```js
app.patch('/api/auth/me', async (c) => {
  const body = await readJson(c);
  if (!isObj(body) || !validName(body.name)) return apiError(c, 400, 'INVALID_INPUT');
  const [row] = await sql`update users set name = ${body.name.trim()} where id = ${c.get('user').id} returning id, name, email`;
  return c.json({ user: toUser(row) });
});
```
`readJson` liefert bei ungültigem JSON bereits 400 `INVALID_JSON` (`server/middleware/errors.mjs`). Angemeldeter Nutzer: `c.get('user').id` (für `undo_log.user_id`).

**Repository je Request** (Fabrik-Muster aus `server/test/helpers/pg-repo.mjs` Zeilen 20-33 plus Research Muster 2):
```js
const repo = new Repository(new PgEngine(sql, { by: instanceId, inTx }), { now, uuid });
const events = [];
repo.addEventListener('change', (e) => { const { entity, op, id } = e.detail; events.push({ entity, op, id }); });
const data = await repo.tasks.update(c.req.param('id'), body);
return c.json({ data, events });
```
Achtung: `createApp` reicht `now` als `() => Date` an den Sitzungs-Store; `Repository` erwartet `now: () => string` (ISO). Nicht ungeprüft durchreichen.

### `server/app.mjs` (config)

**Middleware-Reihenfolge** (Zeilen 46-67):
```js
app.use('*', async (c, next) => { await next(); withHeaders(c.res); });
app.use('/api/*', createCsrf({ trustProxy: config.trustProxy, contentTypeExceptions: csrfContentTypeExceptions }));
app.use('/api/auth/*', bodyLimit({ maxSize: 16 * 1024, onError: (c) => apiError(c, 413, 'PAYLOAD_TOO_LARGE') }));
app.use('/api/*', createSessionMiddleware({ store, cookie }));
app.use('/api/*', createDefaultDeny());
...
registerAuthRoutes(app, app.deps);
app.notFound((c) => withHeaders(notFound(c)));
app.onError((err, c) => withHeaders(onError(err, c)));
```
Neue `bodyLimit`-Zeilen stehen neben der Auth-Zeile (256 KB je Entitäten-Pfad, Anhänge `config.uploadMaxBytes + 1024` mit 413 `QUOTA`).

**Zu ändern** (Zeilen 41-44): `withHeaders` überschreibt heute immer. Die Anhangs-Header brauchen "nur setzen, wenn noch nicht vorhanden".

**CSRF-Ausnahme** (`server/middleware/csrf.mjs`): Form `{ pathPrefix: '/api/attachments', types: ATTACHMENT_TYPES }`, fest in `createApp`. `DELETE` ohne `content-type: application/json` ergibt 415.

**Fehlerformat** (`server/middleware/errors.mjs`):
```js
export function apiError(c, status, code, headers) {
  return c.json({ error: { code } }, status, headers);
}
export const onError = (err, c) => {
  if (err instanceof HTTPException) return err.getResponse();
  return apiError(c, 500, 'INTERNAL');
};
```
`onError` um `mapPgError(err)` und `errorToWire` erweitern. `apiError` kennt nur `code`; Zusatzfelder (`entity, id, reason, currentVersion, fields`) kommen aus `errorToWire`.

### `src/data/wire.js` (utility, transform)

**Analog:** `server/db/pg-errors.mjs` (Zeilen 57-76, eine Abbildungsfunktion, Allowlist-Sets als `Object.freeze`), Klassen aus `src/data/errors.js`:

```js
export class ConflictError extends RepositoryError {
  constructor(entity, id, { currentVersion, reason = 'version' } = {}) { ... }
}
export class NotFoundError  { constructor(entity, id) }
export class ValidationError { constructor(fields /* [{ field, code }] */) }
export class QuotaError { constructor({ cause } = {}) }
export class StorageUnavailableError { constructor(reason = 'unavailable', { cause } = {}) }
```
`wireToError` baut echte Instanzen dieser Klassen. Nie `message` oder `cause` übertragen. Datei beginnt mit `// @ts-check`; `test/unit/data-dom-free.test.mjs` importiert jede Datei in `src/data/` mit DOM-Fallen.

### `src/data/http-client.js` (service, request-response)

**Analog:** `src/app/auth/http-gateway.js` Zeilen 50-76
```js
const init = { method, credentials: 'same-origin', headers: { accept: 'application/json' } };
if (method !== 'GET') {
  init.headers = { accept: 'application/json', 'content-type': 'application/json' };
  init.body = JSON.stringify(body ?? {});
}
let res;
try { res = await this.fetchImpl(path, init); }
catch (cause) { throw new AuthError(AUTH_CODES.NETWORK, { cause }); }
let data = null;
if (res.status !== 204) data = await res.json().catch(() => null);
```
Injektion: `fetchImpl = globalThis.fetch?.bind(globalThis)` (Konstruktor, Zeile 37 ff.).

**Timeout** (`src/app/auth/server-mode.js` Zeilen 26-49): `AbortController` plus `setTimeout`, `clearTimeout` im `finally`; der Body-Read läuft unter demselben Abbruch.

Abweichung: `fetch` synchron im Methodenaufruf starten (kein `await` davor), `DELETE` mit `keepalive: true`.

### `src/data/http-repository.js` (store, CRUD)

**Analog:** `src/data/repository.js` (nicht erben, Oberfläche spiegeln)

**Oberfläche:** `tasks, columns, labels, contacts, attachments` je mit `list, get, create, update, delete, restoreDeleted, restore` (`#entityApi`); `meta.get/set`; `seedColumns, moveTask, moveColumn, setDoneColumn, exportSnapshot, replaceAll, clearAll, close, markClosed, closed, instanceId`.

**Schließen/Melden:**
```js
markClosed(reason) {
  if (this.#closed) return;
  this.#closed = true;
  this.dispatchEvent(new CustomEvent('closed', { detail: { reason } }));
}
```

**Ereignisse** (aus `#write`):
```js
this.dispatchEvent(new CustomEvent('change', { detail: { ...e, remote: false } }));
```

**Vorprüfung wie lokal:**
```js
function assertId(entity, id) { if (!isUuid(id)) throw new NotFoundError(entity, String(id)); }
// list-Filter
if (key && filter?.[key] !== undefined && !isUuid(filter[key])) throw new ValidationError([{ field: key, code: 'invalid' }]);
// restoreDeleted
if (!snapIn || typeof snapIn !== 'object' || snapIn.entity !== entity) throw new ValidationError([{ field: '_', code: 'invalid' }]);
```
Snapshot-Form (Typedef `DeleteSnapshot`): `{ entity, record, attachments, tasks, moveTasksTo }`, ergänzt um `undoId`. Die Contract-Suite liest `snap.entity`, `snap.record.id`, `snap.attachments[].id`, `snap.tasks[].id`.

### `src/data/open-for-account.js` (utility)

**Analog:** `src/data/index.js`
```js
export async function openRepository(accountId, { migrations, onBlocked, channel = true, requestPersistence = true } = {}) {
```
Weiche allein am Konto-Objekt (`account.mode === 'server'`), `http-repository.js` per `import()` (Budget-Test zählt nur statische Importe). Kein i18n-Import: Spaltentitel als Option `titles: () => string[]`.

**Aufrufstellen heute:** `src/pages/board.js`, `contacts.js`, `settings.js` jeweils `const repo = await openRepository(account.id);`, ebenso `dashboard.js`; `palette.js`:
```js
repo = repo ?? window.joinBoard?.repo ?? await openRepository(account.id);
```

**Label-Seed:** `src/app/default-labels.js` (idempotent über `meta.labelsSeeded`); für feste UUIDs `CONFLICT` ignorieren.

### `server/db/pg-engine.mjs` (service)

**Einhängepunkte** (Zeilen 263-274):
```js
return await this.#sql.begin(async (tx) => {
  await tx`select set_config(...)`;
  await tx`select pg_advisory_xact_lock(${WRITE_LOCK}::bigint)`;
  return fn(makeStores(tx, storeNames, true));
});
...
return await this.#sql.begin('isolation level repeatable read read only', (tx) =>
  fn(makeStores(tx, storeNames, false)),
);
```
In beiden Zweigen `const result = await fn(...); await this.#inTx?.(tx, result, mode); return result;`. Option wie `by` im Konstruktor (Zeile 236). `mapPgError` im `catch` bleibt.

Bytes-freie Metadaten: `select` für `attachments` (Zeilen 45-54) joint immer `attachment_blobs`; die Route braucht eigenes SQL mit den Spalten `COLUMNS.attachments` (`mappers.mjs` Zeile 89).

### `server/migrations/0006_undo.sql` (migration)

**Analog:** `0005_auth.sql`
```sql
-- 0005: Authentifizierung (Phase 10): Nutzer und Sitzungen.
create table sessions (
  token_hash bytea primary key,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  ...
);
create index sessions_user_id on sessions (user_id);
```
Kopfkommentar, Kleinschreibung, keine `change_log`-Trigger auf den Undo-Tabellen. Migrationen haben gesperrte Checksummen: 0001 bis 0005 nicht anfassen. `migrate.db.test.mjs` Zeilen 96-105 prüft Tabellen- und Triggerlisten.

### `server/routes/undo.mjs` und Purge in `server/main.mjs`

**Analog:** `server/main.mjs` Zeilen 95-99
```js
const purge = () => app.deps.store.purgeExpired().catch(() => console.error('Sitzungs-Aufräumen fehlgeschlagen.'));
await purge();
purgeTimer = setInterval(purge, PURGE_INTERVAL_MS);
purgeTimer.unref();
```
Den Undo-Purge in dieselbe `purge`-Funktion aufnehmen. SQL-Stil: Tagged Templates, Transaktion mit `sql.begin` (Beispiel `auth.mjs`, Passwortwechsel).

### `src/board/move.js` (component)

**Bestehender Schreib- und Fehlerpfad** (Zeilen 170-182):
```js
const neighbors = neighborIds(cardIds(columnId, taskId), index);
try {
  await repo.moveTask(taskId, { columnId, ...neighbors });
} catch (error) {
  console.error(error);
  await finishVt();
  await rerender().catch((e) => console.error(e));
  toast(t('move.error'));
  cardOf(taskId)?.querySelector('a')?.focus();
  return 'failed';
}
```
Ergänzen: `version` über `getVersion(id)` in `ctx` (Signatur Zeile 33), Zweige 409 `version` (`reload()` + `move.error.conflict`) und 404 (`focusCardOrFallback`, `server.gone.task`).

**Versionsquelle:** `src/board/controller.js` `taskMap` (Zeile 28, aktualisiert in `renderOne` Zeilen 54-55), Verdrahtung Zeile 88, `focusCardOrFallback` Zeile 91.

**Move-Menü** (`move-menu.js`, Klick-Handler): `await mover.applyMove(id, to, {...})` ohne `isBusy`-Sperre; hier bzw. im Mover eine Promise-Kette je Task.

### `src/task/dialog.js` (component)

**Speichern und Fehlerzweige** (Funktion `save`, ab Zeile 202):
```js
if (busy || !validateTaskForm(form)) return;
busy = true;
...
} catch (error) {
  if (isName(error, 'ConflictError')) {
    toast(t('task.error.conflict'));
    try { state.task = await repo.tasks.get(state.task.id); } catch {}
  } else if (isName(error, 'NotFoundError') && retry) { ... return save(form, false); }
  else if (isName(error, 'ValidationError')) showErrors(form, fromValidationError(error));
  else { toast(t('task.error.save')); reportStorageError(error); }
} finally { busy = false; }
```
`isName` (Zeile 14) vergleicht `e.name`; `NOT_FOUND` greift über den Code-Fallback nicht.

**Dialog-Hinweis** (`askDiscard`, Zeilen 193-199), Vorlage für `notify.js`:
```js
if (dialog.querySelector('.inline-notice')) return;
const notice = h('div', { class: 'inline-notice', role: 'alert' }, h('p', {}, t('task.dirty')), ...);
dialog.querySelector('form')?.prepend(notice);
```
Für Server-Hinweise `role="status"` und eigener Marker, damit sie den Verwerfen-Hinweis nicht blockieren (der prüft nur `.inline-notice`). `.inline-notice` ist in `styles/components/task-dialog.css` Zeile 177 definiert, also auf `login.html` prüfen, ob die Datei über `styles/index.css` geladen wird (Budget beachten).

**Entwurf** (Zeilen 53-54, 119-127): `readTaskForm(form)`, `state.snapshot`; Wiederherstellung über `renderEdit(task, columnId)`, danach `state.snapshot = ''`. Boot-Reihenfolge in `board.js`: nach `await taskDialog.syncFromUrl()`.

### `src/ui/notify.js` (utility)

**Entdopplung** (`src/app/storage-notice.js` Zeilen 13-26):
```js
function isShowing(message) {
  const region = globalThis.document?.getElementById('toasts');
  if (!region) return false;
  return [...region.querySelectorAll('.toast p')].some((p) => p.textContent === message);
}
function toastOnce(message, options) { if (!isShowing(message)) toast(message, options); }
```
**Verzögertes Einfügen in Live-Region** (`src/ui/announcer.js`, `announce`): `region.replaceChildren(); setTimeout(() => region.append(h('span', { lang }, message)), 50);`

Modaler Dialog: `dialog:modal`; oberster ist der zuletzt geöffnete. DOM nur über `h()` aus `src/ui/dom.js`.

### `src/app/storage-notice.js` (Änderung)

Zeilen 32-48: `reportStorageError(err)` verzweigt nach `err.code`. Davor den `err.remote`-Zweig (`server.error.unreachable`, auch für `QUOTA`).

### `src/app/boot-page.js` (Änderung)

**Boot-Fehler** (Zeilen 24-44 `showBootError`): `AUTH_CODES.NETWORK` ergibt `auth.error.network` mit Wiederholen-Knopf; für `err.remote` denselben Schlüssel wählen.
**Guard** (Zeile 118): `location.replace('/login?next=' + encodeURIComponent(location.pathname + location.search));` hier `&reason=expired` anhängen, wenn der Marker `mode: 'server'` war.
**Zeile 130:** `await onReady?.(...)` liegt außerhalb von `try`; umschließen.

### `src/app/session-expiry.js` (utility)

**Storage-Zugriff** (`boot-page.js`, Flash-Block):
```js
try {
  flash = sessionStorage.getItem(FLASH_KEY);
  if (flash) sessionStorage.removeItem(FLASH_KEY);
} catch { /* gesperrt */ }
```
Schlüssel-Konvention `join.*` (`session.js`: `SESSION_KEY = 'join.session'`). Rückkehrziel nur über `safeNext` und `ROUTES`.

### `src/pages/login.js` / `login.html`

`<div id="login-notice" role="status"></div>` innerhalb `.auth-card` (login.html Zeile 42), vor dem Formular (Zeile 43). Sprachwechsel läuft heute über eine `rerender`-Variable (login.js Zeile 19):
```js
document.addEventListener('localechange', () => rerender?.());
```
Für den Hinweis einen eigenen Listener nehmen, weil `rerender` beim Submit auf `null` gesetzt wird. Entfernen, sobald `showSummaryOnly`/`showErrors` läuft.

### `src/task/delete-queue.js`

```js
try { await repo.tasks.delete(id, { version }); }
catch (e) {
  const err = e;
  if (err?.code !== 'NOT_FOUND' && err?.name !== 'NotFoundError') throw e;
} finally { hidden.delete(id); }
```
Bei `repo.remote` auch `NOT_FOUND` weiterwerfen. Kein `await` vor `repo.tasks.delete` (Commit bei `pagehide`, `archive.js` Zeile 149 ff.). Undo-Aufrufer: `dialog.js` `deleteTask`, `archive.js` `doDelete` (Zeilen 69-89, `catch` ruft nur `reportStorageError`).

### `src/app/contacts/controller.js`

**Zu ändern** (Submit-Handler): `version: cur?.version` durch die in `openForm` gemerkte Version ersetzen; im Zweig `err instanceof ConflictError` nicht mehr `dialog.close()`. `remove()` und die Undo-`onAction` haben je einen `catch` mit `if (!reportStorageError(err)) toast(t('error.generic'));`; davor die Zweige `NOT_FOUND`/`CONFLICT` (`server.gone.contact`, `undo.error.*`). `actions.js` `undoDelete` bleibt unverändert.

### Tests

**`contract-http.db.test.mjs`**, Analog `server/test/contract-pg.test.mjs`:
```js
describe('Contract-Suite: Repository + PgEngine', { skip: await dbSkipReason() }, () => {
  let db;
  before(async () => { db = await createTestDb(); });
  after(async () => { await db?.drop(); });
  for (const c of cases) {
    test(c.name, async () => {
      await resetDb(db.sql);
      await c.run({ create: async () => ..., assert: assertAdapter });
    });
  }
});
```
`assertAdapter` und `resetDb` aus `helpers/pg-repo.mjs`. `resetDb` leert `users` nicht, die Sitzung überlebt also; `undo_log, undo_blobs` in die `truncate`-Zeile (Zeile 15) aufnehmen.

**Angemeldeter Client**, Analog `server/test/helpers/auth.mjs`: `makeAuthApp({ sql })`, `signup(app, data)`, `cookieFrom(res)`, `asUser(cookie)`, `SAME_ORIGIN`.

**Default-deny:** `server/test/auth/default-deny.test.mjs` liest `app.routes` automatisch. Der `sql`-Stub dort verlangt, dass Registrierung und `createApp` die DB nicht berühren.

**Parallelität:** `server/test/pg-concurrency.db.test.mjs` ("zwei Updates mit gleicher Version: genau ein Sieger") mit `Promise.allSettled`.

**Unit mit Fake-fetch**, Analog `test/unit/http-gateway.test.mjs`:
```js
const reply = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300, status,
  headers: { get: (k) => ({ 'content-type': 'application/json', ...headers })[k.toLowerCase()] ?? null },
  json: async () => body,
});
```

**Server-E2E**, Analog `test/e2e-server/auth-server.spec.js` (Zeilen 1-40): `test.describe.configure({ mode: 'serial' })`, eigener `browser.newContext`, `RUN = Date.now().toString(36)` für eindeutige E-Mails, `CODE = 'e2e-team-code'`, axe-`TAGS`. Zwei Nutzer: zwei Kontexte.

**Browser-Contract**, Analog `test/contract/browser-runner.mjs`: `export async function runCase(name)`, `import('/src/data/...')`, per `page.route` eingespeist.

**Contract-Server**, Analog `tools/e2e-server.mjs`: `probeDb`, `createTestDb`, `loadConfig`, `createApp`, `createCombinedServer`, Zusatz-Endpunkt `POST /__e2e/drop-db`; `tools/e2e-teardown.mjs` ruft ihn auf.

## Gemeinsame Muster

| Muster | Quelle | Gilt für |
|---|---|---|
| Kopfkommentar deutsch, `// @ts-check` in `src/` | alle Dateien in `src/data/` | alle neuen Module |
| Abhängigkeiten injizierbar (`fetchImpl`, `now`, `uuid`, `session`) | `http-gateway.js`, `createApp`, `Repository` | Client, Routen, Tests |
| Fehler nur über `code`, keine `message` ausgeben oder loggen | `errors.js`, `middleware/errors.mjs`, `main.mjs` `reportError` | Server und Client |
| Auth: Default-deny plus Sitzung, keine Prüfung je Route | `middleware/session.mjs` | alle neuen Routen |
| Validierung nur in `normalizeCreate`/`normalizePatch` | `repository.js` | Routen bleiben dünn |
| Texte nur per `t()`, DOM nur per `h()`/`textContent` | `ui/dom.js`, `dialog.js` | alle UI-Änderungen |
| i18n: flache Schlüssel, identische Mengen DE/EN | `src/i18n/de.js`, `test/unit/i18n.test.mjs` | UI-SPEC-Schlüssel; `auth.error.sessionExpired` existiert bereits (de.js, Zeile ca. 533) |
| Budgets | `test/unit/budget.test.mjs` (`board.html` 106 KB, `login.html` 53 KB) | statisch importierte neue Helfer |

## Ohne Analog

| Datei / Aspekt | Rolle | Grund |
|---|---|---|
| Entwurfssicherung in `src/app/session-expiry.js` | utility | Es gibt keine Formular-Persistenz; Research Muster 8 und UI-SPEC §5 verwenden |
| Roher Binär-Upload und Content-Auslieferung in `attachments.mjs` | route | Keine Datei-Route vorhanden; Research Muster 5 verwenden |

## Metadaten

**Durchsucht:** `server/`, `src/`, `test/`, `tools/`, `styles/components/`
**Datum:** 2026-12-29
