# Phase 13: Konto, Team-Identität und Datenhoheit - Pattern Map

**Mapped:** 2026-12-29
**Analysierte Dateien:** 59 (neu und geändert, `contacts.html` optional nicht mitgezählt)
**Analoge gefunden:** 59 / 59 (`dialog-metrics.js` nur teilweise, siehe „No Analog Found“)

Alle Zeilenangaben beziehen sich auf den Stand `afee11b`.

## File Classification

### Server

| Datei | Neu/Änd. | Rolle | Datenfluss | Analog | Güte |
|---|---|---|---|---|---|
| `server/migrations/0009_account_contact.sql` | neu | migration | batch | `0006_undo.sql`, `0008_change_parent.sql` | role-match |
| `server/routes/auth.mjs` (Signup-Tx, `contactId`, `PATCH me`, `delete-account`) | änd. | route | request-response, CRUD | `auth.mjs` Passwortwechsel | exact |
| `server/routes/import.mjs` | neu | route | file-I/O, batch | `attachments.mjs` `upload()` | role-match |
| `server/routes/entities.mjs` (Löschschutz, `/api/contacts/linked`) | änd. | route | CRUD | dieselbe Datei | exact |
| `server/app.mjs` (Route, Body-Limit) | änd. | config | request-response | dieselbe Datei Z. 73-92 | exact |
| `server/auth/sessions.mjs` (`lookup` liefert `contactId`) | änd. | service | CRUD | dieselbe Datei | exact |
| `server/middleware/rate-limit.mjs` (`importUser`) | änd. | middleware | request-response | `AUTH_LIMITS` Z. 5-15 | exact |
| `server/main.mjs` (Purge `imports`) | änd. | config | batch | dieselbe Datei Z. 96-103 | exact |
| `server/test/helpers/pg-repo.mjs`, `api.mjs`; `tools/e2e-server.mjs` | änd. | test | n/a | dieselben Dateien | exact |
| `server/test/{migrate-account-contact,account-contact,account-delete,import}.db.test.mjs` | neu | test | CRUD | `password-change.db.test.mjs`, `entities.db.test.mjs`, `migrate.db.test.mjs` | exact |

### Client

| Datei | Neu/Änd. | Rolle | Datenfluss | Analog | Güte |
|---|---|---|---|---|---|
| `src/data/import-merge.js` | neu | utility (rein) | transform | `src/data/export.js`, `repository.js` `replaceAll` | role-match |
| `src/data/wire.js` (`linked`, `IMPORT_DUPLICATE`) | änd. | utility | transform | dieselbe Datei | exact |
| `src/data/http-repository.js` (`snapshot`, `exportSnapshot`, `importMerge`, `linkedContactIds`) | änd. | service | request-response, file-I/O | dieselbe Datei | exact |
| `src/data/http-client.js` (`timeoutMs` je Request) | änd. | utility | request-response | dieselbe Datei Z. 29-53 | exact |
| `src/app/auth/gateway.js`, `http-gateway.js` | änd. | service | request-response | dieselben Dateien, `local-gateway.js` `deleteAccount` | exact |
| `src/app/self-contact.js` | neu | utility | request-response | `src/app/contacts/actions.js` `isSelf` | exact |
| `src/app/data-settings-server.js` | neu | component | file-I/O, request-response | `src/app/data-settings.js`, `src/pages/settings-password.js` | exact |
| `src/app/export-download.js` | neu | utility | file-I/O | `data-settings.js` `doExport` | exact |
| `src/app/data-settings.js` (Export herausziehen) | änd. | component | file-I/O | dieselbe Datei | exact |
| `src/pages/settings.js` | änd. | component | request-response | dieselbe Datei | exact |
| `src/app/contacts/actions.js`, `controller.js` | änd. | service, controller | CRUD, event-driven | dieselben Dateien | exact |
| `src/app/contacts/delete-conflict.js` | neu | component | event-driven | `controller.js` `saveFailed`, `board/labels-dialog.js` Z. 258 | role-match |
| `src/task/dialog.js`, `src/pages/board.js`, `src/pages/contacts.js` | änd. | component | request-response | dieselben Dateien | exact |
| `src/ui/notify.js` | änd. | utility | event-driven | dieselbe Datei | exact |
| `src/ui/dialog-metrics.js` | neu | utility | event-driven | `src/ui/toast.js` `installDialogToastRegions` | role-match |
| `src/i18n/de.js`, `en.js` | änd. | config | transform | dieselben Dateien | exact |

### Markup, Styles, Texte, Tests

| Datei | Neu/Änd. | Rolle | Datenfluss | Analog | Güte |
|---|---|---|---|---|---|
| `styles/components/{dialog,task-dialog,settings,button}.css` | änd. | config (CSS) | n/a | dieselben Dateien | exact |
| `settings.html` (ggf. `contacts.html`) | änd. | component | n/a | `settings.html` Z. 101-107, 123-177 | exact |
| `privacy.{de,en}.html`, `help.{de,en}.html` | änd. | component (statisch) | n/a | dieselben Seiten | exact |
| `test/unit/{import-merge,self-contact}.test.mjs` | neu | test | transform | `contacts-undo.test.mjs`, `notify.test.mjs` | role-match |
| `test/unit/{wire,http-repository,http-gateway,notify,contacts-undo,legal-pages}.test.mjs` | änd. | test | n/a | dieselben Dateien | exact |
| `test/e2e-server/{account,data-server,data-a11y,dialog-small}.spec.js` | neu | test | request-response | `conflict.spec.js`, `helpers.js`, `test/e2e/a11y.spec.js` | role-match |
| `test/e2e-server/{conflict,auth-server}.spec.js` | änd. | test | n/a | dieselben Dateien | exact |

## Pattern Assignments

### `server/migrations/0009_account_contact.sql`

**Analog:** `server/migrations/0006_undo.sql` (Kopfkommentar, Tabellenstil), Ausgangslage `0005_auth.sql`.

```sql
-- 0006: Undo für Löschungen (Phase 11): Snapshot je Löschung, Bytes der Anhänge, TTL 24 h.
create table undo_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
```

`0005_auth.sql` Z. 4 und 11: `users.contact_id uuid null` existiert bereits, bewusst ohne FK. `contacts` (`0002_entities.sql`): `name`, `email`, `phone` mit `not null default ''`, `version >= 1`, `created_at`/`updated_at` ohne Default, also im Backfill setzen. Das SQL steht in RESEARCH Muster 1.

### `server/routes/auth.mjs`

**Analog:** dieselbe Datei.

**Hilfsfunktionen** (Z. 16-34): `limited(c, r)`, `failed(c, err, { onBusy, onError })`, `withSlot(c, ip, fn)`. Darum bleibt die Löschroute in dieser Datei.

**`delete-account`**: Passwortwechsel kopieren (Z. 145-177):

```js
return withSlot(c, ip, async () => {
  const ipRes = limiter.reserve(`login:ip:${ip}`, limits.loginIp);
  if (ipRes.limited) return limited(c, ipRes);
  const mailRes = limiter.reserve(`login:email:${normEmail(user.email)}`, limits.loginEmail);
  if (mailRes.limited) { ipRes.release(); return limited(c, mailRes); }
  try {
    const [u] = await sql`select password_hash from users where id = ${user.id}`;
    const ok = u && pwLen(body.password) <= PW_MAX && await hasher.verifyPassword(body.password, u.password_hash);
    if (!ok) return apiError(c, 403, 'INVALID_PASSWORD');   // 403, nie 401
    ipRes.release(); mailRes.release();
    ...
  } catch (err) {
    return failed(c, err, { onBusy: [mailRes], onError: [ipRes, mailRes] });
  }
});
```

Cookie löschen wie Logout (Z. 128-134): `cookie.clear(c); c.header('clear-site-data', '"cache"'); return c.body(null, 204);`

**Signup-Tx** (ersetzt Z. 66-74): `EMAIL_TAKEN` wird heute an `err.code`/`err.constraint_name` erkannt (Z. 72). Über `PgEngine` steht das Original in `err.cause`.

**`contactId`**: `toUser` (Z. 12), `returning` in Z. 69 und 141, `select` in Z. 105, `sessions.lookup` (liefert `c.get('user')` für Z. 136).

**`PATCH me`** (Z. 138-143) um `repo.contacts.update` mit `inTx` erweitern, nur bei abweichendem Namen.

### `server/routes/import.mjs`

**Analog:** `server/routes/attachments.mjs` `upload()` (Z. 38-62): Query prüfen, Bytes lesen, Konfigurationslimit, `verifyImage`, dann eine Tx mit `inTx`.

```js
const invalid = (field, code = 'invalid') => new ValidationError([{ field, code }]);   // Z. 20
...
if (bytes.length > uploadLimit(deps.config)) throw new QuotaError();                   // Z. 50
if (!deps.verifyImage(bytes, type)) throw invalid('blob', 'type');                     // Z. 51
const inTx = async (tx, result, mode) => {                                             // Z. 54-58
  if (mode !== 'readwrite') return;
  const [{ n }] = await tx`select count(*)::int as n from attachments where task_id = ${taskId}`;
  if (n > deps.config.uploadMaxPerTask) throw invalid('attachments', 'too_many');      // Wurf = Rollback
};
```

Registrierung: `export function registerImportRoutes(app, deps)` wie Z. 65.

**Instanz-Kennung und Ereignisse:** `makeRequestRepo` (`entities.mjs` Z. 39-52):

```js
const header = c.req.header('x-join-instance');
const by = isUuid(header) ? header : randomUUID();
const repo = new Repository(new PgEngine(sql, { by, inTx }));
```

Der Import braucht eine Tx über fünf Stores, also `new PgEngine(sql, { by, inTx }).tx([...], 'readwrite', fn)` direkt. Lock, Timeouts und `join.by` setzt `tx()` selbst (`pg-engine.mjs` Z. 252-267). Mehr-Store-Beispiel: `readSnapshot` (`entities.mjs` Z. 107-123).

**In-flight-Grenze:** `limiter.acquire(key, max)` (`rate-limit.mjs` Z. 141-153) liefert `{ ok, release }`, `release` im `finally` wie `withSlot`.

### `server/routes/entities.mjs`

**Analog:** dieselbe Datei. `GET /api/contacts/linked` gehört unter „Feste Pfade vor den :id-Routen“ (Z. 134), vor die Schleife über `ENTITY_NAMES`. Der Löschschutz sitzt im generischen Delete-Handler (Z. 208-215):

```js
app.delete(`${base}/:id`, async (c) => {
  const version = c.req.query('version');
  const opts = { version: version === undefined ? undefined : Number(version), moveTasksTo: ... };
  // neu, nur entity === 'contacts': users.contact_id prüfen -> apiError(c, 409, 'CONTACT_LINKED')
  return c.json(await deleteWithUndo(c, deps, entity, c.req.param('id'), opts));
});
```

Schreibantwort: `write(c, deps, fn)` (Z. 126-130) liefert `{ data, events }`.

### `server/app.mjs`

**Analog:** Z. 73-92. Reihenfolge CSRF, Sitzung, Default-deny steht schon davor.

```js
app.use('/api/auth/*', bodyLimit({ maxSize: 16 * 1024, onError: (c) => apiError(c, 413, 'PAYLOAD_TOO_LARGE') }));
app.use('/api/attachments', bodyLimit({ maxSize: uploadLimit(config) + UPLOAD_LIMIT_RESERVE, onError: (c) => apiError(c, 413, 'QUOTA') }));
```

`registerImportRoutes(app, app.deps)` bei Z. 89-92.

### `server/main.mjs`

Purge-Muster Z. 96-103: je Aufgabe ein `.catch(() => console.error('… fehlgeschlagen.'))` ohne Details. Vorbild für die Abfrage ist `purgeUndo` (`server/db/undo-store.mjs` Z. 97-101).

### Testhelfer

- `pg-repo.mjs` Z. 14-17 (`resetDb`): `contacts` aus der `truncate`-Liste nehmen, davor `delete from contacts`. Kein `cascade`. Muss im selben Plan wie 0009 geschehen.
- `api.mjs` Z. 19 (`limits`) und `tools/e2e-server.mjs` Z. 20-23: neuen Limit-Schlüssel mit hochsetzen.

### Server-DB-Tests

**Analog:** `server/test/auth/password-change.db.test.mjs` Z. 8-25:

```js
describe('Passwortwechsel (DB)', { skip: await dbSkipReason() }, () => {
  before(async () => { db = await createTestDb(); sql = db.sql; });
  after(async () => { await db?.drop(); });
  beforeEach(async () => {
    await truncateAuth(sql);
    ({ app } = makeAuthApp({ sql }));
  ...
  const change = (c, body) => post(app, '/api/auth/password', body, { cookie: c });
```

Für Entitäten: `entities.db.test.mjs` (`makeApiApp`, `apiFetch(app, await loginAs(app))`, `resetDb` plus `truncateAuth`). Für den Backfill: `migrate.db.test.mjs` Z. 15-25 (`createTestDb({ migrate: false })`, Temp-Verzeichnis, `runMigrations(db.sql, dir)`).

### `src/data/import-merge.js`

**Analog:** `src/data/export.js` (Kopf, DOM-frei, JSDoc) und `repository.js` Z. 219-254 (Self-Mapping, fertige Datensätze).

```js
// @ts-check
// Exportformat `join-export` v1: Aufbau, strikte Import-Validierung, Migration.
// DOM-frei; kein Zugriff auf Browser-Globals beim Import. Fehlermeldungen enthalten nie Feldwerte.
```

```js
const rec = normalizeCreate(entity, input, { uuid: this.#uuid });   // #prepareCreate
rec.id ??= this.#uuid();
return Object.assign(rec, { version: 1, createdAt: ts, updatedAt: ts });
```

Eingabe ist `parseExport(text).data` (`export.js` Z. 196-259), Anhänge tragen dort bereits `blob`. Positionen über `keysBetween` (`fractional-index.js`).

### `src/data/wire.js`

Z. 36: `const REASONS = [... 'version', 'exists', 'not_empty', 'neighbor', 'constraint']`, `linked` ergänzen. Z. 88-91 fällt sonst still auf `'version'` zurück. Z. 119-122: unbekannte Codes entscheidet der HTTP-Status, deshalb `CONTACT_LINKED` und `IMPORT_DUPLICATE` ausdrücklich abbilden. Test je Code nach dem `CASES`-Muster in `test/unit/wire.test.mjs` (Rundreise).

### `src/data/http-repository.js`

**Analog:** dieselbe Datei. `exportSnapshot()` steht in Z. 169 als `unsupported`; `replaceAll`/`clearAll` (ab Z. 173) bleiben so.

```js
// Aufrufe laufen immer durch #run; #read/#write (Z. 121 meldet events als 'change')
changes(since, { signal } = {}) {
  return this.#run(() => this.#read('/api/changes', { query: { since }, signal }));
}
```

Roher Body wie beim Anhang-Upload in `#attachmentApi` (Z. 230 ff.):

```js
const data = await this.#write('POST', '/api/attachments', {
  query: { taskId: rec.taskId, name: rec.name, id }, raw: rec.blob, contentType: rec.blob.type,
});
```

Bytes: `#content(id)` (Z. 225). Achtung: `attachments.list` schluckt 404 (`return null`), der Export darf das nicht.

`http-client.js` Z. 53: `setTimeout(..., raw !== undefined || blob ? uploadTimeoutMs : timeoutMs)`; optionales `timeoutMs` in `RequestOptions` (Z. 7-16) und in der Destrukturierung Z. 29 ergänzen.

Unit-Test: `http-repository.test.mjs` Z. ~254 („replaceAll, clearAll, exportSnapshot … unsupported“) anpassen; Fake `reply`/`fake` steht am Dateianfang.

### `src/app/auth/gateway.js` und `http-gateway.js`

- `gateway.js` Z. 4-17: `INVALID_PASSWORD` in `AUTH_CODES`, sonst macht `errorCode` (`http-gateway.js` Z. 12-17) daraus `SERVER`.
- `http-gateway.js` Z. 20: `toAccount` um `contactId` erweitern.
- Neue Methode nach dem Muster `changePassword` (Z. 149-151): `await this.request('POST', '/api/auth/delete-account', { password })`. 403 löst den Sitzungsablauf (Z. 70-80) nicht aus.
- `deleteAccount` (Z. 153-161) bleibt für Gast und lokal; Kommentar aktualisieren.

**Lokales Aufräumen**, Analog `local-gateway.js` Z. 209-224:

```js
await this.deleteDb(dbName(id), { onWaiting });
if (id !== GUEST_ID) await this.#guard(async () => (await this.#reg()).remove(id));
clearSession(this.#stores());
clearBackupPrefs(this.storage ? this.storage.local : globalThis.localStorage, id);
```

Bausteine: `deleteDatabaseWait` (`local-gateway.js` Z. 246), `Registry.remove` (`registry.js` Z. 80), `openRegistry` (Z. 93), `clearBackupPrefs` (`backup-prefs.js`), `clearDraft` (`session-expiry.js` Z. 73).

### `src/app/self-contact.js`

**Analog:** `contacts/actions.js` Z. 4-6 und `task/dialog.js` Z. 81:

```js
const selfId = async () => (await repo.meta.get('selfContactId').catch(() => null)) ?? null;
```

Zielform in RESEARCH Muster 8. Aufrufstellen: `controller.js` Z. 82 und Z. 535, `actions.js` Z. 6 (wirkt auf `deleteContact` Z. 9-15 und `updateContact` Z. 24-30), `dialog.js` Z. 81. `account` durchreichen: `pages/contacts.js` (`initContacts({ repo, gateway, root: document })`), `pages/board.js` (`initTaskDialog({ repo, board: window.joinBoard, labelsDialog })`), Signaturen `controller.js` Z. 24 und `task/dialog.js` Z. 23.

### `src/app/data-settings-server.js`

**Analog:** `src/app/data-settings.js`; Passwortfeld nach `src/pages/settings-password.js`.

**Kopf, Imports, Helfer** (`data-settings.js` Z. 1-33): `t`, `openDialog`, `toast`, `FLASH_KEY`; `const $ = (sel) => root.querySelector(sel)`; `dialogOf(id)`.

**Esc-Sperre** (Z. 34-39):

```js
const busyDialogs = new Set();
d.addEventListener('cancel', (e) => { if (busyDialogs.has(d)) e.preventDefault(); });
```

`setBusy` (Z. 41-49) setzt `disabled`. Die UI-SPEC verlangt `guard()` aus `ui/busy.js` (aria, Fokus bleibt); nur die `busyDialogs`-Idee übernehmen.

**Dateiprüfung** (Z. 144-171): `file.size > EXPORT_LIMITS.fileBytes`, `file.text()`, `parseExport`, Fehlercode über die Map `ERROR_KEYS` (Z. 13-19). Zurücksetzen bei `change` und `close` (Z. 119-127, 171-172).

**Flash nach Kontolöschung** (Z. 235-236):

```js
try { sessionStorage.setItem(FLASH_KEY, 'auth.accountDeleted'); } catch { /* gesperrt */ }
location.replace('/login');
```

**Auslöser** (Z. 240-260): eine delegierte `click`-Behandlung über `data-action`.

**Passwortfehler** (`settings-password.js` Z. 16-18, 44-57):

```js
initPasswordToggles(form);   // erwartet [data-pw] und [data-pw-toggle] im selben Elternelement
...
showErrors(form, [{ field: 'pw-old', code: 'invalid' }], { messages: { 'pw-old': t('settings.password.wrongCurrent') } })
...
commonAuthError(err) ?? t('error.generic')   // RATE_LIMITED, dazu lockSubmit(submit, err)
```

Markup des Feldes: `settings.html` Z. 103. Fehlertexte bei Sprachwechsel über eine `rerender`-Funktion neu zeichnen (Z. 19-21).

### `src/app/export-download.js` (aus `data-settings.js`)

Z. 64-106 herausziehen: `aria-busy` auf allen `[data-action="export"]`, Label nach 200 ms, Download über verstecktes `<a>`, `writeLastExport`, Toast, `finally`.

```js
const { buildExport, exportFileName } = await import('../data/export.js');
const snapshot = await repo.exportSnapshot();   // Server: snapshot.meta.selfContactId = account.contactId
const doc = await buildExport(snapshot);
```

Im Dialog („Vorher exportieren“) stellt `finally` heute fest `data.export.button` wieder her (Z. 102). Der Schlüssel muss je Button kommen (`data.server.delete.export`).

### `src/pages/settings.js`

Z. 43-55 und 77:

```js
const [repo, { initDataSettings }] = await Promise.all([openPageRepository(account), import('../app/data-settings.js')]);
initDataSettings({ repo, account, gateway, root: document });
...
if (account.mode !== 'server') await initLocalData({ account, gateway, serverMode });
```

Server-Zweig mit derselben Lazy-Form ergänzen; `#daten` erst nach der Verdrahtung einblenden, dann `hashchange` und `jumpToData()` (Z. 32-37, 53-54). Kommentare Z. 39-48 sind danach veraltet.

### `settings.html`

Abschnitt `#daten` ab Z. 109, Zeile `#account-delete-row` Z. 127 (bleibt `hidden` im HTML, `html-rules.test.mjs` Z. 89-93), Dialoge `#import-dialog` (Footer Z. 159), `#clear-dialog` (Z. 168), `#delete-dialog` (Z. 176).

### `src/app/contacts/actions.js`

Z. 8-15: `deleteContact` um `{ version, account }` erweitern, `repo.contacts.delete(id, { version })`. `commonApi.delete` sendet die Version bereits als Query (`http-repository.js` ab Z. 182). Test: `contacts-undo.test.mjs` Z. 8-18 (`setup()` mit `createMemoryRepository`) und Z. 53-61.

### `src/app/contacts/controller.js` und `delete-conflict.js`

**Detail-Aktionen** (`renderDetail`, ab Z. 112): der Zweig `c.id === selfId` mit `h('p', { class: 'field-hint' }, t('contacts.selfNote'))` ist die Vorlage für die Fälle „eigen (Server)“ und „verknüpft“. Heute `del.addEventListener('click', () => remove(c.id))`, neu mit `c.version`.

**Löschen** (Z. 428-450):

```js
function remove(id) { return guard(busyTargets(), () => runRemove(id)); }
...
try { snap = await deleteContact(repo, id); }
catch (err) {
  if (err?.code !== 'NOT_FOUND') { reportFailure(err); return; }
  await showWithout(neighbourId).catch(reportFailure);
  notify(t('server.gone.contact'));
  return;
}
```

Hier die Zweige `CONFLICT`/`linked` und `CONFLICT`/`version` einfügen.

**Konflikt-Hinweis** (`saveFailed`, ab Z. 354):

```js
conflictVersion = err.currentVersion ?? null;
notify(t('server.conflict.contact'), {
  title: t('conflict.title'),
  actions: [
    { label: t('conflict.reapply'), onSelect: reapply },
    { label: t('conflict.load'), onSelect: loadCurrent },
  ],
});
```

Dynamisches Dialog-Markup: `board/labels-dialog.js` Z. 258 (`dlg.append(heading, h('div', { class: 'dialog-body' }, text), h('div', { class: 'dialog-footer' }, keep, ok))`), öffnen mit `openDialog` aus `ui/dialog.js`.

**Verknüpft-Liste:** in `load()` (Z. 80-83) und `applyRemote()` (Z. 530-545) parallel laden. Das `Promise.all` in Z. 535 ist der Ort.

**Entfällt:** `awaitingHint` (Z. 59, 205, 583, 588-591), Import `appendNoticeText` (Z. 13).

### `src/task/dialog.js`

Z. 81 (Selbst-ID), Z. 12 (Import), Z. 725-740 `watchFirstInput` und Aufruf Z. 796 entfallen. Z. 166: `.task-footer` mit „Aufgabe löschen“ (Icon-Variante unter 400 px).

### `src/ui/notify.js`

Zwei Layout-Änderungen: `showInDialog` (Z. 88-101) setzt erst den leeren Kasten ein, `fillNotice` (Z. 64-81) folgt 50 ms später. Messen vor `clearDialogNotice` (Z. 90).

```js
const buttons = actions.map(({ label }) => h('button', { class: 'btn', 'data-variant': 'secondary', type: 'button' }, label)); // Z. 66: tone ergänzen
box.scrollIntoView({ block: 'nearest' });                          // Z. 77: entfällt beim Versatz-Ausgleich
dialog.style.setProperty('--notice-h', `${box.offsetHeight}px`);   // Z. 79: an ResizeObserver abgeben
```

Reine Rechenfunktion exportieren wie `pickChannel` (Z. 27-30) und in `test/unit/notify.test.mjs` testen. `appendNoticeText` (Z. 38-49) entfällt.

### `src/ui/dialog-metrics.js`

**Analog:** `src/ui/toast.js` Z. 130-138:

```js
export function installDialogToastRegions(doc = document) {
  if (observedDocs.has(doc) || typeof MutationObserver === 'undefined') return;
  observedDocs.add(doc);
  new MutationObserver((records) => {
    for (const { target } of records) {
      const dialog = /** @type {HTMLDialogElement} */ (target);
      if (dialog.localName === 'dialog' && dialog.open && modalDialogs(doc).includes(dialog)) ensureRegion(dialog);
    }
  }).observe(doc.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });
}
```

Aufruf neben `boot-page.js` Z. 82. Neu verbinden nach `replaceChildren` wie `reattachToastRegion` (aufgerufen in `task/dialog.js` `frame()`).

### CSS

- `dialog.css` Z. 51-58 (`.dialog-footer` sticky, ohne Hintergrund), Z. 61-75 (Hinweis; `@media (max-height: 500px)` in Z. 68 ersetzen).
- `task-dialog.css` `.task-footer` (ab Z. 142) ist die Vorlage für den deckenden Fuß:

```css
inset-block-end: calc(-1 * var(--space-lg));
margin-inline: calc(-1 * var(--space-lg));
background: var(--surface-solid);
border-block-start: 1px solid var(--line);
@media (max-height: 480px) { position: static; }
@media (forced-colors: active) { background: Canvas; border-block-start-color: CanvasText; }
```

  `.task-dialog { scroll-padding-block-end }` (Z. 163) wandert als `var(--dialog-foot-h, 0px)` nach `.dialog`.
- `settings.css` Z. 32 `.btn[data-tone="danger"] { color: var(--urgent); }` nach `button.css` (bei `&[data-variant="danger"]`, Z. 43). `.import-error` und `.note` (Z. 34-60) liegen in `settings.css`.
- Fuß-Buttons mit `.dialog-footer > .btn` selektieren; die Toast-Region liegt im Fuß (`toast.css` Z. 50).

### `privacy.{de,en}.html`, `help.{de,en}.html`

Abschnittsform in der Datenschutzerklärung: `<h2 id="…">`, `<p>`, `<ul>`, `<dl>`; der neue Abschnitt steht zwischen `#server-logs` und `#rechtsgrundlagen`.

Hilfe:

```html
<details name="help" class="legal-help" id="kontakte">
<summary>Kontakte</summary>
<p>Unter <a href="/contacts">Kontakte</a> legst du Personen an und weist sie Aufgaben zu. Die Liste ist alphabetisch sortiert.</p>
</details>
```

`#datensicherung` und `#datenschutz` auf die lokale Version eingrenzen.

**Testzwänge** (`test/unit/legal-pages.test.mjs`): Z. 43 Datum `2026-12-29`; Z. 48 kein `\+\d|\bTel` (also nicht „Telefon“/„Telephone“); Z. 51-57 gleiche `h2`-Zahl und Id-Folge DE/EN; Z. 63 und 83 Pflichtstrings; Z. 88 Id-Liste der Hilfe auf 13 erweitern.

### E2E

- Nutzer und API: `helpers.js` `testUser`, `newUserContext`, `apiAs`, `triggerPoll`, `booted`, `CODE`.
- Aufbau: `conflict.spec.js` Z. 9-40 (zwei Kontexte, `mode: 'serial'`, `created[]` mit Aufräumen in `afterAll`), Helfer `createContact`, `muteFeed`, `editContact`, `notice`, `action(dialog, key)` mit Texten aus `de.js`. Kontakt-Fälle ab Z. 191.
- Geteiltes Board: angelegte Datensätze (auch importierte) wieder entfernen, sonst stören sie `move-conflict.spec.js`.
- axe und Themes: `test/e2e/a11y.spec.js` (`prepare` Z. 59, `scan` Z. 9, Theme/Sprach-Schleife ab „Phase 7“, 320-px-Block am Dateiende).
- `auth-server.spec.js` Z. 236-260 („Konto löschen ist im Servermodus ausgeblendet“) ersetzen; `freshUser` Z. 172.
- `test/e2e/settings-daten.spec.js` ist die Vorlage für die Prüfung von `/settings#daten` im Server-Modus.

## Shared Patterns

### Schreibende Server-Transaktion
**Quelle:** `server/db/pg-engine.mjs` Z. 252-269
**Für:** Signup, `PATCH me`, Import, Konto löschen
`tx()` setzt Timeouts, `join.by` und `pg_advisory_xact_lock(WRITE_LOCK)`; `inTx` läuft vor dem Commit, ein Wurf rollt zurück. Kein Entitäts-SQL außerhalb davon.

### Zugriffsschutz und Fehlerantworten
**Quelle:** `server/app.mjs` Z. 66-71, `apiError`/`readJson` aus `server/middleware/errors.mjs`
**Für:** alle neuen Routen. CSRF, Sitzung und Default-deny gelten ohne Zusatz. Nutzer nur aus `c.get('user')`, nie aus dem Body.

### Meldungen im Client
**Quelle:** `src/ui/notify.js` Z. 109-114, `src/ui/toast.js`
**Für:** alle Dialoge. `toast()` landet bei offenem Modal selbst im Dialog. Nur Texte aus `t()`, eine Ausgabe je Ereignis.

### Doppel-Submit
**Quelle:** `src/ui/busy.js` `guard(target, fn)`
```js
if (buttons.some(isBusy)) return undefined;
for (const name of ATTRS) button.setAttribute(name, 'true');   // aria-busy, aria-disabled
```

### i18n, DOM, CSP
`// @ts-check`, `h()` aus `ui/dom.js`, nur `textContent`, keine Inline-Styles im HTML. Neue Knoten mit `data-i18n` und `applyI18n(node)` (`app/i18n.js`), Plural über `plural()`. Gleiche Schlüsselmengen in `de.js`/`en.js`.

### Lazy-Laden und Budgets
**Quelle:** `test/unit/budget.test.mjs` (statische Importe zählen, `import()` nicht)
**Für:** `data-settings-server.js`, `export-download.js`, `delete-conflict.js`, `import-merge.js`. `notify.js`, `self-contact.js` und `dialog-metrics.js` zählen mit; laut RESEARCH nur 394 B Reserve auf `board.html`.

## No Analog Found

| Datei / Teil | Rolle | Datenfluss | Grund |
|---|---|---|---|
| Höhenbeobachtung mit `ResizeObserver` (`dialog-metrics.js`) | utility | event-driven | Nur das Installationsmuster (`toast.js`) ist übertragbar; RESEARCH Muster 9/10 und UI-SPEC §6/§7 verwenden |

Ohne direktes Vorbild sind außerdem die Idempotenz-Tabelle `imports` (RESEARCH Muster 1 und 5) und der `translate`-Restausgleich in `notify.js` (UI-SPEC §7).

## Metadata

**Suchbereich:** `server/`, `src/`, `styles/`, `test/`, `tools/`, HTML-Seiten
**Datum:** 2026-12-29
