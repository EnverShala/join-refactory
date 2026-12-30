# Phase 14: Härtung und Abnahme - Pattern Map

**Erstellt:** 2026-12-30
**Analysierte Dateien:** 33 Gruppen neuer bzw. geänderter Dateien
**Analoga gefunden:** 32 / 33

Zeilennummern entsprechen dem Stand `fd9c5cc`. Bei geänderten Dateien ist das Analog meist eine vorhandene Stelle in derselben Datei.

## Dateiklassifikation

### Neue Dateien

| Datei (Name ist Vorschlag) | Rolle | Datenfluss | Nächstes Analog | Güte |
|---|---|---|---|---|
| `server/db/purge.mjs` | utility | batch | `server/db/undo-store.mjs` (`purgeUndo`) | exakt |
| `server/migrations/0010_*.sql` | migration | transform | `server/migrations/0009_account_contact.sql`, `0008_change_parent.sql` | exakt |
| `server/test/purge.db.test.mjs` | test | batch | `server/test/undo-store.db.test.mjs` | exakt |
| `server/test/log-audit.db.test.mjs` | test | request-response | `server/test/serve-combined.test.mjs` + `helpers/auth.mjs` | Teiltreffer |
| `server/test/migrate-0010.db.test.mjs` | test | transform | `server/test/migrate-account-contact.db.test.mjs` | exakt |
| `test/e2e-server/two-users.spec.js` | test | event-driven (Poll) | `test/e2e-server/dialog-small.spec.js`, `shared-board.spec.js` | Rolle |
| `test/e2e-server/dialog-errors.spec.js` | test | request-response | `dialog-small.spec.js` + `mock429` in `auth-server.spec.js` | exakt |
| axe-Matrix-Spec (`test/e2e-server/*a11y*.spec.js`) | test | request-response | `test/e2e-server/data-a11y.spec.js` | exakt |
| `src/app/contacts/save-conflict.js` (Lazy-Split, nur bei Budgetbedarf) | component | request-response | `src/app/contacts/delete-conflict.js` | exakt |
| Memory-Fabriken außerhalb des Startgraphen (z. B. `src/data/memory-repository.js`) | utility | CRUD | `src/data/index.js:13-16`, `src/app/auth/registry.js:89-91` | exakt (Verschiebung) |

### Geänderte Dateien

| Datei | Rolle | Datenfluss | Analog / Ansatzstelle | Güte |
|---|---|---|---|---|
| `src/ui/dialog-metrics.js` (`revealInDialog`) | utility | transform | `measure()` Z. 28-34 derselben Datei | exakt |
| `src/app/account-delete-server.js` | component | request-response | `showFieldError`/`showFailure` Z. 139-155 | selbst |
| `src/app/data-settings-server.js`, `src/data/export.js` | component / utility | file-I/O | `showError` Z. 158, `rekey` Z. 12 | selbst |
| `src/ui/announcer.js` | utility | event-driven | `ensureRegion`/`reattachToastRegion` in `src/ui/toast.js` Z. 104-139 | exakt |
| `src/ui/busy.js` | utility | event-driven | `isTextField` / `guard` | selbst |
| `src/app/sync.js`, `src/data/poller.js`, `src/app/sync-status.js` | service | pub-sub / Poll | vorhandene Refresh-Logik | selbst |
| `src/app/boot-page.js`, `styles/components/sync.css` | component | request-response | `showBootError` Z. 25-47 | selbst |
| `src/task/dialog.js`, `styles/components/task-dialog.css` | component | CRUD | `loadCurrent`/`reportLate` Z. ~395-424 | selbst |
| `src/app/contacts/controller.js`, `src/app/shell.js` | component | CRUD | `saveFailed` Z. 385-415 | selbst |
| `src/board/columns.js`, `src/board/labels-dialog.js` | component | CRUD | `columns.js:207,235`, `labels-dialog.js:185` | selbst |
| `src/i18n/de.js`, `en.js`, `test/unit/i18n.test.mjs` | config / test | transform | vorhandener Schlüssel-Test | exakt |
| `server/middleware/errors.mjs` | middleware | request-response | Logzeile in `server/main.mjs` `reportError` | Rolle |
| `server/main.mjs`, `server/config.mjs`, `.env.example` | config | batch | Purge-Block Z. 96-105, `int()` in `config.mjs` | exakt |
| `server/routes/changes.mjs`, `entities.mjs`, `auth.mjs` | route | CRUD | siehe unten | selbst |
| `server/routes/import.mjs`, `server/db/pg-engine.mjs` | route / service | batch | `upsert` in `pg-engine.mjs` | Rolle |
| `server/test/import.db.test.mjs`, `test/e2e-server/sync*.spec.js`, `auth-server.spec.js`, `data-server.spec.js` | test | event-driven | `expect.poll`, `waitForFunction` | selbst |
| `playwright.server.config.js`, `tools/e2e-server.mjs` | config | - | `playwright.config.js:3-10` | exakt |
| `privacy.{de,en}.html`, `accessibility.{de,en}.html`, `tools/check-deps.mjs`, `test/unit/legal-pages.test.mjs` | config / test | - | vorhandene Allowlist | selbst |
| `docs/hosting-headers.md`, `docs/deploy-allinkl.md`, `test/unit/csp.test.mjs` | config / test | file-I/O | Drift-Test `csp.test.mjs:29-35` | exakt |
| `test/unit/budget.test.mjs` | test | - | Kommentar und `APP_BUDGET_BY_PAGE` | selbst |

## Muster je Datei

### `src/ui/dialog-metrics.js`: Helfer `revealInDialog(el)`

**Analog:** dieselbe Datei, Z. 28-34.

```javascript
function setVar(dialog, name, value) { /* schreibt nur geänderte Werte */ }

/** @param {HTMLDialogElement} dialog @param {Watch} watch */
function measure(dialog, { footer, notice }) {
  // Nur ein klebender Fuß verdeckt Inhalt.
  const sticky = footer && getComputedStyle(footer).position === 'sticky';
  setVar(dialog, '--dialog-foot-h', sticky ? `${footer.offsetHeight}px` : '0px');
  setVar(dialog, '--notice-h', notice ? `${notice.offsetHeight}px` : '');
}
```

Selektor des Fußes: `':scope .dialog-footer, :scope .task-footer'` (Z. 6). Der Helfer misst synchron mit derselben Logik und ruft dann `el.scrollIntoView({ block: 'nearest', inline: 'nearest' })`. Keine DOM-Globals auf Top-Level.

Budget: `boot-page.js:84` lädt das Modul nur per `import()`. `account-delete-server.js` und `data-settings-server.js` sind selbst nachgeladen, ein statischer Import dort kostet also nichts im Startpfad. In `contacts/controller.js` oder `task/dialog.js` darf er nicht statisch importiert werden.

---

### `src/app/account-delete-server.js` (D-01)

Vorhandene Mechanik (Z. 139-155). Der Helfer wird nach `focus()` eingehängt, beim Fehlerboxfall mit `input.focus({ preventScroll: true })`.

```javascript
  function showFieldError(key) {
    setText(fieldError, key);
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', 'delete-password-error');
    input.focus();
  }

  function showFailure(err) {
    input.value = '';
    const key = err?.code === 'INVALID_PASSWORD' ? 'data.server.delete.error.password'
      : err?.code === 'RATE_LIMITED' ? 'data.server.delete.error.rate' : 'data.server.delete.error.unknown';
    if (!dialog.open) return void toast(t(key));
    if (err?.code === 'INVALID_PASSWORD') return showFieldError(key);
    setText(errorText, key);
    errorBox.hidden = false;
  }
```

`setText` (Z. 26-29) ist das Muster für den Sprachwechsel: Schlüssel bleibt als `data-i18n` am Element.

```javascript
function setText(el, key) {
  el.setAttribute('data-i18n', key);
  el.textContent = t(key);
}
```

„Vorher exportieren“ (D-04): `runExport({... onExported })` im Klick-Handler von `setup`. Der Toast erscheint auch im Fehlerfall, `onExported` nur bei Erfolg.

---

### `src/app/data-settings-server.js` (D-02, D-04, 13-IN-01/05/06/07)

`showError` setzt heute festen Text. Für 13-IN-05 auf das `setText`-Muster umstellen (`rekey`, Z. 12, ist vorhanden).

```javascript
  function showError(key) {
    errorText.textContent = t(key);
    errorBox.hidden = false;
  }
```

Generationsprüfung (in `onFileChosen`, fehlt direkt nach `await import('../data/export.js')`):

```javascript
      const importId = await importIdFor(account.id, raw);
      if (current !== generation) return;
      preview.replaceChildren(...previewNodes(plan, parsed.counts));
```

Für den Sprachwechsel `plan` und `parsed.counts` in `pending` mitführen und `previewNodes` erneut aufrufen. Vorbild für den Listener am Ende derselben Datei:

```javascript
  lastExportEl.removeAttribute('data-i18n');
  const repaintLastExport = () => paintLastExport(lastExportEl, account);
  repaintLastExport();
  document.addEventListener('localechange', repaintLastExport);
```

Zeile „Labels“: in `previewNodes` `['labels', fileCounts.labels]` durch `counts.newLabels` ersetzen. Duplikat: Zweig `if (key === 'data.server.import.error.duplicate') confirm.disabled = true;` in `submit`. Dort gilt die Reihenfolge aus UI-SPEC §2. Das `finally` setzt `fileInput.disabled = false` erst danach, der Fokus aufs Dateifeld braucht das vorher. Fehlercodes werden in `submitErrorKey` abgebildet (neuer Fall `attachmentSize`).

---

### `src/ui/announcer.js` (D-06, 12-IN-06)

**Analog:** Dialog-Region der Toasts, `src/ui/toast.js` Z. 104-139.

```javascript
function ensureRegion(dialog) {
  let region = regions.get(dialog);
  if (!region) {
    region = dialog.querySelector('.toast-region') ?? h('div', { class: 'toast-region', role: 'status' });
    regions.set(dialog, region);
    dialog.addEventListener('close', () => releaseRegion(dialog));
  }
  placeRegion(dialog, region);
  return region;
}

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

Oberster Dialog: `topModalDialog(document)` aus `src/ui/modal.js` (ohne Abhängigkeiten, kein Importzyklus). Ziel im `insertTimer` bestimmen, nicht beim Aufruf:

```javascript
  insertTimer = setTimeout(() => {
    region.append(h('span', { lang }, message));
  }, 50);
```

FIFO: ersetzt den Einzelplatz `let queued` samt `scheduleQueued()` durch ein Array; `announce()` muss den Timer des Kopfelements weiter neu planen. Wiederanhängen nach `replaceChildren()`: überall dort, wo heute `reattachToastRegion`/`reattachDialogMetrics` aufgerufen wird.

---

### `src/ui/busy.js` (12-IN-13)

```javascript
const isTextField = (el) => el.localName === 'textarea'
  || (el.localName === 'input' && !['button', 'submit', 'reset'].includes(el.type));
```

`checkbox` und `radio` in diese Ausnahmeliste aufnehmen, dann setzt `guard()` die ARIA-Attribute. Klick und Leertaste müssen zusätzlich per `preventDefault` abgefangen werden (`isBusy`). Test: `test/unit/busy.test.mjs`.

---

### `src/app/boot-page.js` (D-05, Boot-Fehler)

Z. 33-46, Ausgangspunkt für den Umbau:

```javascript
  const box = document.createElement('p');
  box.setAttribute('role', 'alert');
  box.className = 'boot-error';
  box.textContent = msg;
  const host = document.querySelector('main') ?? document.body;
  if (lockForms) for (const el of host.querySelectorAll('form :is(input, button)')) el.disabled = true;
  if (network) {
    const retry = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: t('auth.error.retry'), onclick: () => location.reload() });
    retry.dataset.variant = 'secondary';
    host.prepend(retry);
  }
  host.prepend(box);
```

Neu: gemeinsamer Block nach der `h1`, `data-i18n` an Box und Button, übrige Kinder von `main` `hidden`. Die Datei liegt im Startgraphen jeder Seite, Zuwachs klein halten.

---

### `src/app/contacts/controller.js` (13-IN-03/09/11, 12-IN-09/10) und Lazy-Split

Sitzungsbindung und Meldungskanal (Z. 385-415). Dieses Muster gilt auch für `loadCurrent`, `reapply` und den neuen `linked`-Zweig:

```javascript
  async function saveFailed(err, session) {
    // Abgelöste Sitzung: als Toast melden, nie als Hinweis im Dialog eines anderen Kontakts (WR-01).
    const say = (text) => (session === formSession && dialog.open ? notify(text) : toast(text));
    try {
      if (err instanceof ConflictError) {
        await reloadBehindDialog();
        const current = session === formSession && dialog.open;
        if (err.reason === 'gone') { /* ... */ }
        else if (current && err.reason === 'version' && (...)) {
          conflictVersion = err.currentVersion ?? null;
          notify(t('server.conflict.contact'), {
            title: t('conflict.title'),
            actions: [
              { label: t('conflict.reapply'), onSelect: reapply },
              { label: t('conflict.load'), onSelect: loadCurrent },
            ],
          });
        } else say(t('server.conflict.generic'));
      } ...
```

`CONTACT_LINKED`: eigener Zweig `err.reason === 'linked'` mit `notify(..., { title: t('conflict.title') })` ohne Aktionen.

**Lazy-Split (D-11):** Muster `openConflict` (Z. 556-590) und `delete-conflict.js`:

```javascript
    let current, openDeleteConflict;
    try {
      [current, { openDeleteConflict }] = await Promise.all([repo.contacts.get(id), import('./delete-conflict.js')]);
    } catch (error) { /* reportFailure */ }
```

```javascript
// delete-conflict.js: Kopfkommentar, Zustand wird als Optionsobjekt hereingereicht
// @ts-check
// Versionskonflikt beim Kontakt-Löschen (D-23, UI-SPEC §8). Wird erst bei Bedarf per import() geladen.
export function openDeleteConflict({ root, contact, currentVersion, onLoad, onDeleteAnyway, onDismiss }) {
```

13-IN-03: `onDeleteAnyway: (version) => remove(id, version)` und `onSelect: () => onDeleteAnyway(currentVersion)` sind die Stellen für die angezeigte Version.

---

### Memory-Fabriken aus dem Startgraphen (D-11)

```javascript
// src/data/index.js:13-16
export function createMemoryRepository({ channel = null, now, uuid } = {}) {
  return new Repository(new MemoryEngine(STORE_DEFS), { channel, now, uuid });
}
// src/app/auth/registry.js:89-91
export function createMemoryRegistry() {
  return new Registry(new MemoryEngine(/** @type {any} */ (ACCOUNT_DEFS)));
}
```

Die Importzeilen `memory-engine.js` (`data/index.js:5`, `registry.js:4`) müssen verschwinden, ein Re-Export genügt nicht (`STATIC_IMPORT_RE` zählt `export from`). Testimporte anpassen, `test/unit/data-dom-free.test.mjs` prüfen.

---

### `src/task/dialog.js` (12-IN-07/09/11/12/14)

Sitzungsbindung (in `loadCurrent`), auch Vorbild für das Öffnungs-Token in `openTask` (Z. 213-232):

```javascript
    const s = bindSession();
    const id = openId();
    if (!id) return;
    let current;
    try { current = await repo.tasks.get(id); } catch (error) { if (s.alive()) reportReadFailure(error); return; }
    if (!s.alive() || openId() !== id) return;
```

Später Fehler (Z. ~421), Ansatz für `server.gone.task` und `task.savedLate`:

```javascript
  function reportLate(error, name) {
    board.rerender().catch(reportStorageError);
    if (error?.code === 'UNAUTHENTICATED' || reportStorageError(error)) return;
    toast(t('task.error.late', { title: name }));
  }
```

In `openTask` gibt es zwischen `await repo.tasks.get(id)` und `renderView` noch kein Token.

---

### `src/board/columns.js` und `labels-dialog.js`

- `columns.js:207` und `:235`: `t('quickAdd.close')` durch `t('column.dialog.cancel')` ersetzen. `controller.js:305` bleibt.
- `labels-dialog.js:185-193`: `notify(t('server.conflict.label'), ...)` erhält `t(..., { name })`; die Funktion bekommt nur `id`, den Namen aus der Zeile holen.

---

### `src/app/sync-status.js` (D-05 Übersicht, 12-IN-02/03)

```javascript
  for (const el of refreshButtons) {
    el.addEventListener('click', () => {
      if (blocked) return;
      guard(el, async () => {
        const before = statusEvents;
        refreshing++;
        try {
          if (!(await sync.refresh()) && statusEvents === before && shown !== 'ok') say(bannerText);
        } finally {
          refreshing--;
        }
      })?.then(paintBlocked).catch((e) => console.error(e));
    });
  }
```

Sichtbarkeit am Ende: `if (button) button.hidden = false; paintSwitch(); paintLine();`. Das Modul ist nachgeladen (`pages/dashboard.js:131`).

---

### `server/db/purge.mjs` (neu) und `server/main.mjs`

**Analog:** `purgeUndo` (`undo-store.mjs`, Ende):

```javascript
export async function purgeUndo(sql) {
  const res = await sql`delete from undo_log
    where created_at <= now() - make_interval(hours => ${UNDO_TTL_HOURS})`;
  return res.count;
}
```

Zu ersetzender Block in `main.mjs` Z. 96-105 (Fehler je Job mit festem Text):

```javascript
    const purge = () => Promise.all([
      app.deps.store.purgeExpired().catch(() => console.error('Sitzungs-Aufräumen fehlgeschlagen.')),
      purgeUndo(sql).catch(() => console.error('Undo-Aufräumen fehlgeschlagen.')),
      sql`delete from imports where created_at < now() - interval '24 hours'`
        .catch(() => console.error('Import-Aufräumen fehlgeschlagen.')),
    ]);
    await purge();
    purgeTimer = setInterval(purge, PURGE_INTERVAL_MS);
    purgeTimer.unref();
```

Sitzungen: `store.purgeExpired()` in `server/auth/sessions.mjs:88-92`.

**Konfiguration:** `server/config.mjs` `DEFAULTS` (Z. 4-16, Werte als Strings) plus `int('CHANGE_LOG_RETENTION_DAYS', 1, 365)` wie `const sessionTtlHours = int('SESSION_TTL_HOURS', 1, 720);` (Z. 122). `.env.example` um `CHANGE_LOG_RETENTION_DAYS=7`, `server/test/config.test.mjs` ergänzen.

**Cursor-Abfragen** für die Boden-Tabelle: `changes.mjs:40`

```javascript
const [{ cursor, first }] = await tx`select coalesce(max(seq), 0)::int as cursor, min(seq)::int as first from change_log`;
```

und `entities.mjs:116` (`readSnapshot`). `resetDb` in `server/test/helpers/pg-repo.mjs` muss den Boden zurücksetzen.

---

### `server/migrations/0010_*.sql`

Name nach `^(\d{4})_[a-z0-9_]+\.sql$` (`migrate.mjs`). Der Runner führt jede Datei in einer Transaktion aus. Kopfkommentar wie in 0009:

```sql
-- 0009: Eigener Kontakt je Konto (Phase 13, D-01) und Import-Idempotenz (D-09)
-- Der Runner führt die Datei in einer Transaktion aus. ...
create table imports (
  id uuid primary key,
  user_id uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now()
);
```

plpgsql-Vorbild (0008): `create function ... returns trigger language plpgsql as $$ begin ... end $$;`.

---

### `server/middleware/errors.mjs` (D-14)

```javascript
export const onError = (err, c) => {
  if (err instanceof HTTPException) return err.getResponse();
  const { status, body } = errorToWire(mapPgError(err));
  return c.json(body, /** @type {any} */ (status));
};
```

Logregel aus `main.mjs` `reportError`: nur `name` und `code`, nie `message` oder Stack.

```javascript
    const code = typeof err?.code === 'string' ? ` (${err.code})` : '';
    console.error(`Start fehlgeschlagen (unerwarteter Fehler). ${err?.name ?? ''}${code}`.trim());
```

Routenmuster: `routePath(c, -1)` aus `hono/route` (RESEARCH §3). Testmuster für Fehlerabbildung: `server/test/errors-mapping.test.mjs` (`answer(err)`).

---

### Server-Routen (D-24)

- **Restore-Limit (11-IN-01):** `restoreWithUndo` in `entities.mjs:90-106`. Die Zählung gehört in den vorhandenen `inTx` neben `consumeUndo`. Fehlerform wie in `import.mjs` `checkAttachments`: `if (n > config.uploadMaxPerTask) throw invalid('attachments', 'too_many');`
- **Namensspiegelung (13-IN-08):** `syncLinkedAccount` `entities.mjs:133-142`, Aufruf Z. 230 (`body` dort verfügbar).
- **`PATCH me` (13-IN-02):** `auth.mjs` um Z. 223: `const [me] = await sql\`select contact_id ...\``, bei fehlender Zeile `apiError(c, 401, 'UNAUTHENTICATED')`.
- **Anhang zu groß (13-IN-06):** `checkAttachments` wirft `if (blob.size > uploadLimit(config)) throw new QuotaError();`.

---

### `server/db/pg-engine.mjs` und `import.mjs` (Sammel-Insert)

Heutige Schleife in `apply`:

```javascript
    for (const name of STORES) {
      for (const record of plan[name]) await s[name].put(record);
    }
```

`insertMany` neben `put` in `makeStores` (Z. 144 ff.) mit `if (!writable) throw new Error('readonly transaction');`. Die Prüfungen aus `upsert` je Datensatz übernehmen:

```javascript
  const badField = findIllFormedField(record);
  if (badField !== null) throw new ValidationError([{ field: badField, code: 'invalid' }]);
  const data = store === 'attachments' ? await blobBytes(record) : null;
  const row = toRow(store, record);
  if (store === 'tasks') row.subtasks = tx.json(row.subtasks);
  const cols = COLUMNS[store];
  await tx`insert into ${tx(TABLES[store])} ${tx(row, ...cols)} ...`;
```

Blöcke nach RESEARCH §7. `attachment_blobs` wird getrennt eingefügt. Der Vertrag mit `MemoryEngine` (`contract-pg.test.mjs`) bleibt, `insertMany` ist zusätzlich.

---

### Server-Tests

**`purge.db.test.mjs`**, Gerüst aus `undo-store.db.test.mjs`:

```javascript
describe('Undo-Speicher', { skip: await dbSkipReason() }, () => {
  before(async () => { db = await createTestDb(); sql = db.sql; });
  after(async () => { await db?.drop(); });
  beforeEach(async () => {
    await resetDb(sql);
    await truncateAuth(sql);
    userId = await addUser('a@example.org');
  });
  const count = async (table) => (await sql`select count(*)::int as n from ${sql(table)}`)[0].n;
```

Für das Feed-Reset: `feed(since)` aus `changes.db.test.mjs` mit `makeApiApp`, `loginAs`, `apiFetch`.

**`log-audit.db.test.mjs`:** echten Server wie in `serve-combined.test.mjs`:

```javascript
server = createCombinedServer({ app: createApp({ sql: fakeSql, config }) });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
port = server.address().port;
```

mit echter DB (`createTestDb`), `REGISTRATION` und Hasher aus `helpers/auth.mjs` (`createCountingHasher`, `SAME_ORIGIN`). `createApp` nimmt `{ sql, config, hasher, limits, getIp }`; `getIp` hier weglassen. Das Abfangen von `console.*`/`stdout`/`stderr` hat kein Vorbild.

**`import.db.test.mjs` (13-IN-13):** `await new Promise((r) => setTimeout(r, 50));` (drei Stellen) durch Pollen auf `limitedApp.deps.limiter.inflightSize > 0` ersetzen. Die Eigenschaft wird in derselben Datei schon geprüft (`assert.equal(limitedApp.deps.limiter.inflightSize, 0)`).

---

### `test/e2e-server/two-users.spec.js` (neu, D-19/D-21)

**Analog:** `dialog-small.spec.js` (Kopf) und `helpers.js`.

```javascript
import { RUN, CODE, booted, newUserContext, testUser, apiAs, triggerPoll } from './helpers.js';

test.describe.configure({ mode: 'serial' });
const BASE = 'http://127.0.0.1:4174';

test.beforeAll(async ({ browser }) => {
  [a, b] = await Promise.all([
    newUserContext(browser, BASE, { ...testUser('klein-a', 'Alma Klein'), code: CODE }),
    newUserContext(browser, BASE, { ...testUser('klein-b', 'Ben Klein'), code: CODE }),
  ]);
});
test.afterAll(async () => { /* angelegte ids per apiAs DELETE ?version= entfernen */
  await Promise.all([a?.context.close(), b?.context.close()]);
});
```

Board und DB sind geteilt: eindeutige Titel mit `RUN`, eigene Daten wieder löschen. Cookie per `context.cookies()` prüfen. keepalive-Stelle im Client: `src/data/http-client.js:47` (`if (keepalive || method === 'DELETE') init.keepalive = true;`); ein E2E für das sofortige Verlassen existiert noch nicht.

---

### `test/e2e-server/dialog-errors.spec.js` (neu, D-03)

Messung aus `dialog-small.spec.js`:

```javascript
const SMALL = [{ width: 320, height: 568 }, { width: 375, height: 667 }];

async function expectReachable(field) {
  await field.focus();
  await expect(field).toBeInViewport();
  const box = await field.boundingBox();
  const hit = await field.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x, y)),
    [box.x + box.width / 2, box.y + box.height / 2]);
  expect(hit, 'elementFromPoint in der Feldmitte').toBe(true);
}
```

Achtung: für Fehlerboxen ohne `field.focus()` messen, zusätzlich Unterkante gegen Oberkante `.dialog-footer` (8 px). Fehler erzeugen wie `mock429` (`auth-server.spec.js:344-356`):

```javascript
  await p.route(route, (r) => r.fulfill({
    status: 429,
    contentType: 'application/json',
    headers: retryAfter ? { 'retry-after': retryAfter } : {},
    body: JSON.stringify({ error: { code: 'RATE_LIMITED' } }),
  }));
```

Netzabbruch: `route.abort()`. Aufräumen: `page.unrouteAll({ behavior: 'ignoreErrors' })`.

---

### axe-Matrix (D-22)

**Analog:** `data-a11y.spec.js`. `scan()` und `TAGS` nach `helpers.js` ziehen (Seite als Parameter).

```javascript
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function scan() {
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const msg = violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} (${n.failureSummary})`).join(' | ')}`).join('\n');
  expect(violations, msg).toEqual([]);
}
```

Theme und Sprache: `localStorage` `join.theme`/`join.lang`, dann `about:blank` und `goto`, danach `html[lang]` und `html[data-theme]` prüfen. `DIALOG_COMBOS` entfällt für die neue Matrix (alle vier). Am Ende `localStorage.clear()`.

---

### Wackeltest und Wartezeiten

`auth-server.spec.js` (Test „Abmelden mit noch laufender Datenanfrage“, ab Z. 209): Fix nach RESEARCH §1. `await new Promise((r) => setTimeout(r, 500));` entfällt, `await heldRequest` kommt vor den Klick. Positive Signale: `booted(page)`, `page.waitForFunction`, `expect.poll`, `countRequests` (`helpers.js`).

---

### `playwright.server.config.js` (D-18)

**Analog:** `playwright.config.js` Z. 3-10.

```javascript
const projects = [{ name: 'edge', testIgnore: NO_PERF, use: { ...devices['Desktop Chrome'], channel: 'msedge' } }];
if (process.env.ALL_BROWSERS === '1') {
  projects.push(
    { name: 'firefox', testIgnore: NO_PERF, use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testIgnore: NO_PERF, use: { ...devices['Desktop Safari'] } },
  );
}
```

`tools/e2e-server.mjs`: Limits um `inflightIp: 100` ergänzen (wie `server/test/helpers/api.mjs`); der vorhandene Block baut Objekte `big` je Schlüssel, `inflightIp` ist eine Zahl und gehört daneben.

---

### i18n und `test/unit/i18n.test.mjs` (D-23)

```javascript
test('de und en haben identische Schluesselmengen', () => {
  assert.deepEqual(keys(de), keys(en));
});
test('Platzhalter je Schluessel gleich', () => {
  for (const k of Object.keys(de)) assert.equal(placeholders(de[k]), placeholders(en[k]), k);
});
```

Neu daneben: `de[k] !== en[k]` für alle Schlüssel außer einer festen Liste (RESEARCH §6). Schlüssel und Texte stehen in UI-SPEC „Copywriting Contract“.

---

### Rechtstexte und Links (D-26, D-27)

`tools/check-deps.mjs:18`:

```javascript
const EXTERNAL_LINKS = /<a href="https:\/\/(?:enver-shala\.de\/legalnotice|www\.baden-wuerttemberg\.datenschutz\.de|www\.schlichtungsstelle-bgg\.de)"/g;
```

`legal-pages.test.mjs`: `ALLOWED_URLS` (Z. 10), Id-Liste `['feedback', 'schlichtung', 'pruefung']` (Test `accessibility: ...`), dazu eine Negativprüfung für `id="schlichtung"`. Der Test verlangt in jeder `.legal-date`-Zeile `2026-12-29`; bei neuem „Stand“-Datum muss diese Erwartung je Datei mitgeändert werden. DE und EN brauchen gleiche Ids.

---

### Hosting-Doku (D-28) und Drift-Test

**Analog:** `csp.test.mjs:29-35`.

```javascript
test('docs/hosting-headers.md enthaelt exakt die CSP aus tools/csp.mjs (Drift-Schutz)', () => {
  const doc = readFileSync(new URL('docs/hosting-headers.md', ROOT), 'utf8');
  const line = doc.split(/\r?\n/).find((l) => l.startsWith('Content-Security-Policy: '));
  assert.ok(line, 'CSP-Zeile fehlt in hosting-headers.md');
  assert.equal(line.slice('Content-Security-Policy: '.length), CSP);
});
```

Quelle für den neuen Abgleich: `scripts/htaccess.template`, Block `<IfModule mod_headers.c>` (`Header always set <Name> "<Wert>"`, `__CSP__`, `<FilesMatch>`). Die vorhandenen nginx-Tests (Z. 60-92) verlangen Snippet, `include` in jeder `location` mit `add_header`, `root /srv/join/dist;` und die Caddy-Zeilen.

## Gemeinsame Muster

### Meldungskanal
**Quelle:** `src/ui/notify.js` (`notify`), `src/ui/toast.js` (`toast`). **Gilt für:** alle Client-Fixes. `notify` wählt Toast oder Hinweis im obersten Dialog; nur Texte aus `t()`, nie Servertexte.

### Sitzungsbindung asynchroner Pfade
**Quelle:** `bindSession()` in `task/dialog.js`, `formSession` in `contacts/controller.js`, `generation` in `data-settings-server.js`. Nach jedem `await` prüfen.

### Sprachwechsel
Schlüssel als `data-i18n` am Element halten (`setText`/`rekey`) statt festem Text; zusammengesetzte Inhalte über `localechange` neu zeichnen.

### Nachladen selten genutzter Pfade
`await import(...)` bzw. `import(...).then(...).catch(...)` mit `toast(t('error.generic'))` (`data-settings-server.js:283`). Nur statische Importe zählen ins Budget; nach allen Fixes mit `BUDGET_DUMP=1` messen.

### Server-Logs
Feste Texte plus höchstens `name`/`code` (`main.mjs`, `errors.mjs` Kopfkommentar „Nie err.message ausgeben oder loggen“).

### Checkout
CRLF beibehalten; keine Datei komplett auf LF umschreiben.

## Ohne Analog

| Datei / Teil | Rolle | Datenfluss | Grund |
|---|---|---|---|
| Ausgabe-Mitschnitt im Log-Audit (`console.*`, `process.stdout/stderr`) und statischer Logger-Check | test | request-response | Kein vorhandener Test fängt Serverausgaben ab; Vorgaben in RESEARCH §3 |

Ebenfalls ohne Vorbild, aber Teil größerer Dateien: Inhalte des Servermodus-Abschnitts (nginx-Proxy, PostgreSQL-Logparameter, `pg_dump`), siehe RESEARCH §9.

## Hinweise für den Planer

1. UI-SPEC „Autonome Entscheidungen“ Punkt 2 nennt zusätzlich den Schlüssel `data.server.import.error.attachmentSizeGeneric`; er fehlt in der Copy-Tabelle. Im i18n-Plan mit anlegen.
2. UI-SPEC §9 verlangt ein neues „Stand“-Datum, `legal-pages.test.mjs` prüft fest auf `2026-12-29` (siehe oben).
3. Ist-Stand der IN-Befunde aus Phase 11 (teils erledigt) steht in RESEARCH §7; nicht erneut geprüft.

## Metadaten

**Suchbereich:** `src/`, `server/`, `test/`, `tools/`, `scripts/`, `docs/`, Playwright-Konfigurationen
**Datum:** 2026-12-30
