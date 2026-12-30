# Phase 12: Sync, Konflikte und Fehler-UX - Pattern Map

**Erstellt:** 2026-12-29
**Analysierte Dateien:** rund 50 neue bzw. geänderte Dateien
**Analoga:** alle außer den reinen Bausteinen unter "Ohne Analog" haben ein Vorbild im Code

## Zuerst lesen: Abweichungen zwischen Vertrag und Code

| Nr. | Befund | Folge für den Plan |
|-----|--------|--------------------|
| 1 | `test/unit/css-rules.test.mjs:52-57` verbietet `color-mix(`, `oklch(` und Farbliterale außerhalb von `styles/10-tokens.css`. Das CSS aus UI-SPEC §6 (`color-mix` in `.card.is-remote-changed`) macht den Test rot. | Neues Token in `10-tokens.css` anlegen (z. B. `--tint-remote`), in `sync.css` nur `var(...)`. |
| 2 | UI-SPEC schreibt `.card.is-remote-changed`; Board-Karten sind `.card-task` (`styles/components/card.css:159`). | Selektor `.card-task.is-remote-changed`. |
| 3 | `css-rules.test.mjs`: je Datei genau ein `@layer components`, Transitions nur mit `--dur*`, kein `!important`. `styles/index.css` enthält nur `@import`. | `sync.css` in `index.css` vor `90-utilities.css` importieren. |
| 4 | `test/unit/data-dom-free.test.mjs` importiert **jede** Datei in `src/data/` mit Fallen auf `window`, `document`, `navigator`, `localStorage`. | `poller.js` darf beim Import nichts davon anfassen; alles injizieren oder erst im Aufruf über `globalThis` lesen. |
| 5 | Spalten-Dialoge haben kein `.dialog-header`: `h2` und `.dialog-body` liegen im `<form>` (`columns.js:49-55`); Label-Bestätigung: `h2` plus `.dialog-body` ohne `<form>`. | `notify` fügt nach `.dialog-header` ein, sonst als erstes Kind von `.dialog-body`. |
| 6 | `toast.js` exportiert bereits ein `createOnce` (Zeile 27), `data/create-once.js` ebenfalls. | Busy-Guard nicht gleich benennen. |

## File Classification

| Neue/geänderte Datei | Rolle | Datenfluss | Nächstes Analog | Güte |
|----------------------|-------|------------|-----------------|------|
| `server/routes/changes.mjs` (neu) | route | request-response | `server/routes/entities.mjs` (`readSnapshot`, `registerEntityRoutes`) | exakt |
| `server/migrations/0008_change_parent.sql` (neu) | migration | event-driven | `server/migrations/0002_entities.sql` (`log_change`) | exakt |
| `server/app.mjs` | config | request-response | eigene Registrierung der Routen | exakt |
| `server/middleware/session.mjs` (kein `touch` beim Poll) | middleware | request-response | `SESSIONLESS_PATHS` in derselben Datei | exakt |
| `server/routes/entities.mjs` (IN-02/03) | route | CRUD | `invalid()`-Prüfungen derselben Datei | exakt |
| `src/data/poller.js` (neu) | service | pub-sub / polling | `src/data/http-client.js` (Fabrik, DOM-frei), `src/board/task-queue.js` | teilweise |
| `src/app/sync-logic.js` (neu) | utility | transform | `src/board/task-queue.js`, `src/board/wip-logic.js` | Rolle |
| `src/app/sync.js` (neu) | controller/component | event-driven | `src/board/columns.js` (`init*`), `src/app/session-expiry.js` | Rolle |
| `src/ui/busy.js` (neu) | utility | event-driven | `setBusy` in `task/dialog.js` und `contacts/controller.js` | exakt |
| `src/ui/notify.js` | component | event-driven | dieselbe Datei plus `askDiscard()` | exakt |
| `src/ui/toast.js` | component | event-driven | dieselbe Datei | exakt |
| `src/data/http-client.js`, `http-repository.js` | service | request-response | eigene Muster | exakt |
| `src/data/create-once.js` (IN-11) | utility | CRUD | eigener `isExists`-Zweig | exakt |
| `src/app/storage-notice.js` (`server.error.read`) | utility | transform | `remoteMessageKey` | exakt |
| `src/app/prefs.js` | store | file-I/O (LocalStorage) | `readShortcutsEnabled` | exakt |
| `src/app/page-repo.js`, `src/pages/{board,contacts,dashboard}.js` | provider/config | request-response | `pages/board.js` | exakt |
| `src/board/controller.js`, `toolbar.js` | controller | event-driven | eigener Change-Handler | exakt |
| `src/board/move.js` (Undo einreihen, Gate-Ende) | controller | event-driven | `createTaskQueue`, `flushDirty` | exakt |
| `src/board/columns.js`, `labels-dialog.js`, `src/task/archive.js`, `task/dialog.js`, `app/contacts/controller.js` | component | CRUD | gegenseitig (siehe unten) | exakt |
| `src/pages/settings.js`, `settings.html` | component | file-I/O | Abschnitt "Tastatur" | exakt |
| `src/pages/login.js` (IN-05), `app/session-expiry.js` (IN-08, `pendingId`) | utility | file-I/O | `clearDraft` / `Draft`-Typ | exakt |
| `board.html`, `contacts.html`, `dashboard.html` | component | - | `.board-controls`, `#user-menu`-Popover | Rolle |
| `styles/components/sync.css` (neu), `10-tokens.css`, `dialog.css`, `toast.css`, `auth.css`, `index.css` | config | - | `settings.css`, `menu.css`, `.inline-notice` | exakt |
| `src/i18n/de.js`, `en.js` | config | - | bestehende `server.*`-Schlüssel | exakt |
| `tools/contrast-pairs.mjs`, `test/unit/budget.test.mjs` | config/test | - | eigene Manifeste | exakt |
| `test/unit/{poller,sync-logic}.test.mjs` | test | - | `test/unit/http-repository.test.mjs`, `create-once.test.mjs` | exakt |
| `server/test/changes.db.test.mjs` | test | request-response | `server/test/entities.db.test.mjs`, `change-log.db.test.mjs` | exakt |
| `test/e2e-server/{sync,sync-busy,conflict,sync-errors,sync-a11y}.spec.js`, `helpers.js` | test | - | `test/e2e-server/move-conflict.spec.js` | exakt |

## Pattern Assignments

### `server/routes/changes.mjs` (route, request-response)

**Analog:** `server/routes/entities.mjs`

**Kopf und Fehlerhelfer** (Zeilen 1-25):
```javascript
import { ValidationError } from '../../src/data/errors.js';
import { isUuid } from '../../src/data/schema.js';

const invalid = (field, code = 'invalid') => new ValidationError([{ field, code }]);
```

**Instanz-ID aus dem Header** (Zeilen 39-41). Für den Feed bei ungültigem Header `null`, nicht `randomUUID()`:
```javascript
const header = c.req.header('x-join-instance');
const by = isUuid(header) ? header : randomUUID();
```

**Cursor** (Zeilen 114-115):
```javascript
const [{ cursor }] = await tx`select coalesce(max(seq), 0)::int as cursor from change_log`;
result.cursor = cursor;
```

**Registrierung** (Zeilen 130-132): `export function registerChangesRoute(app, deps) { app.get('/api/changes', async (c) => c.json(...)); }` mit `const { sql } = deps;`.

Transaktion und Reset-Regeln: RESEARCH "Pattern 1" (`sql.begin('isolation level repeatable read read only', ...)`, `by is distinct from`, `since < min - 1`, `limit 501`).

**Fehlerbehandlung:** nur werfen; `onError` (`server/middleware/errors.mjs:14-19`) bildet auf `{ error: { code } }` ab. Kein try/catch in der Route.

**Auth/CSRF:** kommt global aus `app.mjs`, nichts in der Route.

### `server/app.mjs`

Zeilen 100-102: nach `registerEntityRoutes(app, app.deps);` die neue Registrierung ergänzen, Import oben neben Zeilen 8-9. `Cache-Control: no-store` kommt aus `HEADERS` (Zeilen 61-70).

### `server/middleware/session.mjs` (Poll ohne `touch`)

Vorbild ist die Pfad-Ausnahmeliste (Zeilen 16-17, 24-31):
```javascript
export const SESSIONLESS_PATHS = Object.freeze(['/api/health']);
...
const s = await store.lookup(token);
if (s) {
  await store.touch(s);   // für GET /api/changes überspringen, lookup/set bleiben
  c.set('session', s);
  c.set('user', s.user);
}
```

### `server/routes/entities.mjs` (IN-02/03)

Aktuell (Zeilen 156-174):
```javascript
app.put('/api/columns/done-column', async (c) => {
  const { id } = await readObject(c);
  return write(c, deps, (repo) => repo.setDoneColumn(id));
});
app.post('/api/tasks/:id/move', async (c) => {
  const { columnId, beforeId, afterId, version } = await readObject(c);
  return write(c, deps, (repo) => repo.moveTask(c.req.param('id'), { columnId, beforeId, afterId, version }));
});
```
Ergänzen mit `throw invalid(...)` vor `write`. Move-Pflicht nur bei `!deps.contractRoutes` (RESEARCH "Server-Härtung"); beide Move-Routen.

### `server/migrations/0008_change_parent.sql`

**Analog:** `0002_entities.sql` Zeilen 77-102 (`log_change()`: `nullif(current_setting('join.by', true), '')`, `lower(left(tg_op, 1))`, `return null`, Trigger `after insert or update or delete ... for each row`). 0002 nicht ändern (Checksummen-Prüfung in `server/db/migrate.mjs:96-100`). SQL-Entwurf: RESEARCH "Pattern 2". `resetDb` (`server/test/helpers/pg-repo.mjs:15`) leert `change_log` bereits.

### `src/data/poller.js` und `src/data/http-client.js`

**Analog:** `createHttpClient` als Fabrik mit injizierten Abhängigkeiten (`http-client.js:19-20`):
```javascript
export function createHttpClient({ fetchImpl, instanceId, timeoutMs = 20000, uploadTimeoutMs = 60000, onUnauthenticated, onClosed }) {
  let notified = false;
```
Gleiches Muster: `createPoller({ fetchChanges, setTimer, clearTimer, random, isHidden, ... })`, Datei mit `// @ts-check` und Kopfkommentar "DOM-frei beim Import".

**Abbruch und 401** (Zeilen 33, 47, 55-64): Der Client hat schon einen eigenen `AbortController`. Eine neue Option `signal` muss daran gekoppelt werden, nicht ihn ersetzen. Bei 401 bleibt das Promise absichtlich offen (`return new Promise(() => {})`), deshalb auf das Repository-Ereignis `closed` stoppen.

**Fehlerklasse** (Zeilen 51, 65): `throw networkError(cause)` und `throw wireToError(res.status, ...)`. Hier `status`, `retryAfter`, `read: method === 'GET'` anhängen (vorher gibt es `res.headers?.get`, Testfake `reply()` in `http-repository.test.mjs:9-15` hat `headers.get`).

**`HttpRepository.changes(since, { signal })`** nach dem Muster `http-repository.js:104-114` (`#run` + `#read`):
```javascript
return this.#run(() => this.#read('/api/changes', { query: { since }, signal }));
```
Die `change`-Ereignisform (Zeilen 122-124) ist `{ entity, op, id, remote }`; Feed-Ereignisse tragen `ids` und `remote: true` und werden erst vom Gate ausgelöst.

### `src/app/sync-logic.js` (DOM-frei)

**Analog:** `src/board/task-queue.js` (vollständig 33 Zeilen): `// @ts-check`, Fabrikfunktion, private `Map`, JSDoc, Rückgabe eines kleinen Objekts `return { run, pending };`. Für die Ansage-Drossel Uhr injizieren. Plural: `plural(key, n)` aus `src/app/i18n.js:80`.

Relative Zeit: `relDue` in `src/task/dialog.js:106-111` (`new Intl.RelativeTimeFormat(getLocale(), { numeric: 'auto' }).format(days, 'day')`).

### `src/app/sync.js` (Gate, Übernahme, Banner, Menü)

**Analog für den Aufbau:** `export function initColumns({ board, controller, repo, root = document })` (`columns.js:19`): ein Kontextobjekt, Elemente per `h()`/`icon()`, Texte nur über `t()`, `announce()` für Ansagen.

**Laden per `import()`** nur bei `repo.remote`, Muster `boot-page.js:130-135`:
```javascript
try {
  const [{ initPalette }, { initShortcuts }] = await Promise.all([import('./palette.js'), import('./shortcuts.js')]);
  initShortcuts({ palette: initPalette({ account }) });
} catch (err) {
  console.error(err);
}
```

**Gate-Ende im Mover** (`move.js`, `flushDirty`/`endGesture`/`shouldDefer`):
```javascript
function flushDirty() {
  if (isBusy() || !dirty) return;
  dirty = false;
  const full = needsLoad && reload;
  needsLoad = false;
  (full ? reload() : rerender()).catch((e) => console.error(e));
}
```
`controller.mover.isBusy()` ist von außen erreichbar (`controller.js:392`).

**Ansage:** `announceQueued` hat nur einen Platz (`announcer.js:10-23`); Fokus-Meldung und Summe zu einem String verbinden.

**Popover-Positionierung:** `initMenus` (`ui/menu.js:36-60`) behandelt jedes `.menu[popover]` und fokussiert beim Öffnen `.menu-item`. `#sync-menu` hat keine `.menu-item`, bekommt aber Position und Resize automatisch, wenn es beim Boot im HTML steht.

### `src/app/page-repo.js`, Seiten

`page-repo.js:11-16` ist der einzige Weg zum Repository (`mode-call-sites.test.mjs` prüft das). `pages/board.js:18-20`: `prime()` direkt nach `openPageRepository(account)` und **vor** `ensureDefaultLabels`/`initBoard`. Einstellungen rufen `openPageRepository` ebenfalls, dürfen aber nicht pollen; den Poller also nicht in `openPageRepository` selbst starten.

### `src/board/controller.js` (atomares Neurendern)

**Zu ersetzende Stellen:**
```javascript
// Zeilen 233-244
async function doLoad() {
  try {
    await loadLookups();
    board.replaceChildren();      // verwirft Fokus, Scroll, Eingaben
    await rerender();
  } catch (error) { ... }
}
// Zeilen 282-291
repo.addEventListener('change', (e) => {
  if (!e.detail.remote) localPending = true;
  if (mover.shouldDefer(e.detail)) return;
  const { entity } = e.detail;
  if (entity === 'tasks') load2();
  else if (entity === 'columns' || entity === 'labels' || entity === 'contacts') load();
});
```
**Beibehalten/nachnutzen:** Fokus-Schlüssel aus `rerender` (Zeilen 76-88, um `data-column-menu`, `data-quick-open`, `h2` erweitern), `focusCardOrFallback` (103-107), `columnGone` (191-197, Fokus auf `.column-head h2` sonst `h1`), `renderColumn` + `applyFilter` + `ensureAdd`, `settled()` (313-321).

**Hervorhebung mit Ablaufzeit** nach `highlightColumn` (Zeilen 376-383: Attribut setzen, `clearTimeout`, `setTimeout` zum Entfernen). Nach `renderColumn` erneut setzen.

**Boot-Fehler:** erster `await load()` (Zeile 385) muss im Servermodus weiterwerfen, damit `boot-page.js:136-142` `showBootError` zeigt.

`toolbar.js:159-169`: reagiert bereits nur auf `entity`; keine Anpassung an `ids` nötig. `pages/dashboard.js:113-118` (`queueMicrotask`-Bündelung, Fokus per `href`) ist für `ids` ebenfalls neutral.

### `src/app/contacts/controller.js`

**Change-Handler** (Zeilen 378-383), künftig auf `entity === 'contacts'` filtern, Detail-Fokus und `sync.focus.contactGone`:
```javascript
repo.addEventListener('change', async (e) => {
  if (!e.detail?.remote) return;
  const keep = document.activeElement?.closest?.('a.contact-row')?.getAttribute('data-id');
  await refresh();
  if (keep) rowFor(keep)?.focus();
});
```
**Nachbarzeile als Fokusziel:** `remove()` Zeilen 326-329 und `showWithout()` 363-371.

**Konflikt** (Zeilen 305-312): `baseVersion = ...version` und `pendingBase = pending.version` entfernen; `err.currentVersion` nur für "erneut anwenden" merken. `reloadBehindDialog()` (228-233) weiter vor der Meldung aufrufen.

**Doppelte Ausgabe** Zeilen 293-294 (`toast` + `announce`): nur `toast` behalten.

**Draft** (178-181): `pendingId` ergänzen; `restoreDraft` (184-207) übernimmt ihn nach `openForm`.

### `src/task/dialog.js`

**Konflikt heute** (in `save`, Zweig `ConflictError && repo.remote`):
```javascript
state.task = await repo.tasks.get(state.task.id).catch(() => ({ ...state.task, version: err.currentVersion ?? state.task.version }));
state.stored = null;
board.rerender().catch(reportStorageError);
notify(t('server.conflict.task'));
```
Neu: `state.task.version` bleibt, `notify` mit `title` und `actions`. Ebenso `onExists: (stored) => { state.task = stored; }` im Anlegen-Pfad.

Weitere Stellen: `setBusy` (Busy-Guard), `frame()` ersetzt per `replaceChildren` auch Hinweis und Toast-Region, `askDiscard()` unterscheidet per `.inline-notice:not([data-notice])` (beibehalten), `registerDraftProvider` (um `pendingId` erweitern), doppelte Ausgabe `toast(t('task.saved')); announce(t('task.saved'))` im Anlegen-Pfad (Dialog ist dort schon zu, `announce` entfernen). `adoptLabelOnlyVersion()` ist das Vorbild für "nur unkritisch geändert"-Vergleiche.

### `src/ui/busy.js` (neu)

**Analog:** `contacts/controller.js:211-219` (identisch in `task/dialog.js`, `setBusy`):
```javascript
/** aria statt disabled, damit der Fokus bleibt; Doppelklicks fängt das busy-Flag ab. */
function setBusy(on) {
  busy = on;
  for (const btn of [...]) {
    for (const name of ['aria-busy', 'aria-disabled']) {
      if (on) btn?.setAttribute(name, 'true'); else btn?.removeAttribute(name);
    }
  }
}
```
Vorschlag: `guard(button, async fn)`, das bei laufendem Aufruf sofort zurückkehrt. Ersetzt `ok.disabled = true` (`labels-dialog.js:170`) und das lokale `let busy` in `columns.js:232-245`.

### `src/ui/notify.js`

**Kern heute** (Zeilen 47-60):
```javascript
function showInDialog(dialog, message) {
  const current = dialog.querySelector(NOTICE);
  if (current && texts.get(current) === message) return;   // künftig: neu einsetzen
  current?.remove();
  // Erst den leeren Container einsetzen, dann den Text: so sagen Screenreader ihn an.
  const box = h('div', { class: 'inline-notice', role: 'status', 'data-notice': 'server' });
  texts.set(box, message);
  (dialog.querySelector('form') ?? dialog).prepend(box);    // künftig: nach .dialog-header
  setTimeout(() => box.append(h('p', {}, message)), 50);
  if (watched.has(dialog)) return;
  watched.add(dialog);
  dialog.addEventListener('close', () => clearDialogNotice(dialog));
}
```
**Aktionen:** Markup wie `askDiscard()` (`h('div', { class: 'notice-actions' }, keep, drop)`, Buttons `class: 'btn', 'data-variant': 'secondary', type: 'button'`). Signatur: `notify(message, { title?, actions?, role?, doc? })`. `pickChannel` und `modalDialogs` bleiben (Unit-Test `test/unit/notify.test.mjs`). Die Ein-Argument-Aufrufer (`storage-notice.js`, `controller.js`, `archive.js`) müssen weiter funktionieren.

### `src/ui/toast.js`

`toast()` wählt heute fest `#toasts` (Zeilen 50-52: `const region = document.getElementById('toasts'); if (!region) return { close() {} };`). Zielregion über dieselbe Logik wie `pickChannel`/`modalDialogs` aus `notify.js` bestimmen (Vorsicht Importzyklus: `notify.js` importiert `toast.js`, die Dialog-Ermittlung gehört also nach `toast.js` oder in ein eigenes Modul). `closers` (WeakMap, Zeile 11) liefert das Handle für das Umhängen. `observeStack` beobachtet nur die erste Region. `isShowing` (`storage-notice.js:16-20`) und `notify.js:73` suchen nur in `#toasts`; an die Dialog-Region anpassen.

### `src/board/columns.js` und `labels-dialog.js`

**Heute:** Dialog schließt vor der Antwort (`columns.js:90, 125, 173`):
```javascript
renameDlg.close();
try {
  await repo.columns.update(id, { version: col.version, title });
  await controller.settled();
  announce(t('column.announce.renamed', { name: title }));
} catch (error) { await fail(error); }
refocus(id);
```
Neu: `close()` erst nach Erfolg; im `catch` Dialog offen lassen und `notify`. `fail()` (Zeilen 23-29) und `refocus` (32) bleiben; `col` für "Aktuellen Stand laden" nach `controller.reload()` neu mit `colOf(id)` holen.

**Vorbild "erst handeln, dann schließen":** `labels-dialog.js:167-181`.

**Vorbild für fremd gelöscht:** `labels-dialog.js:49-58` (`gone()`: Hinweis, Neuladen, Fokus auf Nachbarzeile).

**Zu ersetzen:** `toast(t('column.error.save'))` in `labels-dialog.js:41` und `:95` durch `notify`. `create()` (133-153) und `ok`-Klick mit Busy-Guard.

### `src/task/archive.js`

`doRestore`/`doDelete` (Zeilen 80-119) mit Busy-Guard; doppelte `announce` in Zeilen 90, 117, 133 entfernen (bei offenem Modal ist nur der Toast im Dialog hörbar). `failed()` (70-77) zeigt das Muster "erst `refresh`, dann `notify`". `render()` ersetzt per `dialog.replaceChildren(head, body)` (Zeile 39): Toast-Region und Hinweis wieder anhängen. `close`-Handler (169-173) ruft `queue.commit()`: den Lösch-Toast dort über sein Handle beenden.

### `src/board/move.js` (Undo einreihen)

```javascript
onAction: () => {
  // Kein Undo parallel zu einer laufenden Geste oder einem laufenden Schreibvorgang (CR-01).
  if (isBusy()) return;    // künftig: merken und nach flushDirty/endGesture ausführen
```
`queue` (`createTaskQueue`, je Karte) serialisiert Schreibvorgänge bereits.

### `src/data/create-once.js` (IN-11)

Zeilen 33-35:
```javascript
} catch (error) {
  if (!isExists(error)) throw error;
  const stored = await api.get(id);   // NOT_FOUND hier -> ConflictError reason 'gone'
```
Import `ConflictError` aus `./errors.js`. Aufrufer prüfen `reason` (Kontakt-Dialog: `server.gone.contact`).

### `src/app/storage-notice.js`

Zeilen 41-48: in `remoteMessageKey` bei `reason === 'unavailable'` nach `err.read` zwischen `server.error.read` und `server.error.unreachable` wählen. Test: `test/unit/storage-notice.test.mjs` und `http-repository.test.mjs`.

### `src/app/prefs.js`, Einstellungen

**Präferenz** (Zeilen 72-89), für `join.autoRefresh` kopieren:
```javascript
export function readShortcutsEnabled() {
  try { return localStorage.getItem('join.shortcuts') !== 'off'; } catch { return true; }
}
export function setShortcutsEnabled(on) {
  try { localStorage.setItem('join.shortcuts', on ? 'on' : 'off'); } catch { /* Storage gesperrt */ }
  document.dispatchEvent(new CustomEvent('shortcutschange', { detail: { enabled: on } }));
}
```
Ein `storage`-Listener existiert noch nicht; neu bauen.

**Markup** (`settings.html:81-90`): `section.settings-group` > `h2` > `div.settings-row` mit `input type="checkbox" role="switch" aria-describedby`, `label`, `<span data-switch-state aria-hidden="true">`, `p.field-hint`. `#sync-section` mit `hidden`, Einblenden wie `#password-section` (`settings.js:40-43`).

**Verdrahtung:** `settings.js:6-9` `paintState` nutzt `document.querySelector('[data-switch-state]')` (nur das erste Element). Mit zwei Schaltern auf `box.closest('.settings-row')` umstellen.

### HTML und CSS

- `board.html`: Sync-Schaltfläche in `.board-controls` vor `[data-action="open-archive"]`, gleiche Button-Form (`class="btn" data-variant="secondary"`, SVG-Sprite `#clock`, `span data-i18n`). Popover nach dem Muster `popovertarget="user-menu"` / `<div id="user-menu" class="menu" popover>`.
- `contacts.html:56`: `.page-head` enthält `h1` und `#contact-new`; beide Buttons in ein `.cluster`.
- `.sync-banner` baut auf `.inline-notice` auf (`styles/components/task-dialog.css:177-188`: `display: grid; gap; padding var(--space-md); border 2px var(--border-control); radius-md`, `.notice-actions` flex-wrap). `.boot-error` gleiche Werte.
- `.dialog-notice` sticky: `.dialog` ist der Scroll-Container (`dialog.css`, `overflow: auto`), `.dialog-footer` nutzt schon `position: sticky`.
- `.sync-popover`: Basis `.menu[popover]` (`menu.css`), nur Breite, Padding und `gap` überschreiben.
- `.contact-row` hat `border: 2px solid transparent` (`contacts.css:59-68`); Hervorhebung per `box-shadow: inset`.
- `forced-colors`-Block je Komponente innerhalb desselben `@layer`, Muster `settings.css:62-67`.
- `auth.css:43-55`: `#login-notice .inline-notice p { gap: var(--space-sm) }` auf `--space-xs`.
- Durations: `--dur-slow` wird bei reduced motion schon auf 0 s gesetzt (`10-tokens.css:136`).

## Test-Muster

### `test/unit/poller.test.mjs`, `sync-logic.test.mjs`
Aus `http-repository.test.mjs:9-35`: `reply(status, body)`, `fake(...responses)` mit `calls`, `hang(url, init)` (hängt bis Abbruch), `settled(promise)`.

### `server/test/changes.db.test.mjs`
Aus `entities.db.test.mjs:12-50`:
```javascript
describe('...', { skip: await dbSkipReason() }, () => {
  before(async () => { db = await createTestDb(); app = makeApiApp({ sql: db.sql }); });
  after(async () => { await db?.drop(); });
  beforeEach(async () => { await resetDb(db.sql); await truncateAuth(db.sql); fetchApi = apiFetch(app, await loginAs(app)); });
```
Instanz-ID per Header `x-join-instance`. Für den 422-Test ohne `version` eine App **ohne** `contractRoutes`. Trigger-Assertions wie `change-log.db.test.mjs:40` (`const log = () => sql\`select seq::int as seq, entity, id, op, by from change_log order by seq\``).

### `test/e2e-server/*.spec.js`
Aus `move-conflict.spec.js`: `test.describe.configure({ mode: 'serial' })`, zwei Nutzer per `newUserContext` in `beforeAll`, `afterEach` mit `unrouteAll`, Helfer `api(user, method, path, data)` mit `origin` und `x-join-instance`, Texte aus `de.js`. Der Helfer sollte nach `helpers.js` wandern; dort auch "Abruf anstoßen" (`window.dispatchEvent(new Event('focus'))`) und "Sichtbarkeit setzen". `workers: 1`, gemeinsames Board: eindeutige Titel mit `RUN`.

## Shared Patterns

**Authentifizierung/CSRF** (alle `/api`): `server/app.mjs:79-84`, nichts pro Route. Client: 401 nur über `http-client`, dann `expireSession()` (`page-repo.js:14`).

**Meldungskanal:** `notify()` für Fehler und Konflikte, `toast()` für Erfolg mit Aktion, `announce()`/`announceQueued()` für reine Ansagen. Nie zwei davon mit gleichem Text.

**Fehlerweiche im Frontend** (`controller.js:110-117`):
```javascript
const code = error?.code;
if (code === 'UNAUTHENTICATED') return;
await rerender().catch((e) => console.error(e));   // erst neu rendern
if (code === 'NOT_FOUND') notify(t('server.gone.task'));
else if (code === 'CONFLICT') notify(t('server.delete.conflict'));
else reportStorageError(error);
```

**DOM-Erzeugung:** nur `h()`/`icon()` (`src/ui/dom.js`), kein `innerHTML`, Texte nur aus `t()`/`plural()`.

**i18n:** `de.js` und `en.js` mit identischen Schlüsseln (`test/unit/i18n.test.mjs`); Liste in UI-SPEC "Copywriting Contract".

**Module:** `// @ts-check` plus einzeiliger deutscher Kopfkommentar, JSDoc für Parameter, `init*({ repo, root })`.

**Budget:** `test/unit/budget.test.mjs:17-27` zählt den statischen Importgraphen; `import()` zählt nicht. Anhebungen nur mit Messwert (`BUDGET_DUMP=1`) und Datum im Kommentar. CSS zählt für alle Seiten.

**Kontrast:** neue Paare in `tools/contrast-pairs.mjs` über `STACKS` (z. B. `glass-in-col` plus `overlay` mit dem neuen Token).

## Ohne Analog

| Baustein | Rolle | Datenfluss | Stattdessen |
|----------|-------|------------|-------------|
| Takt, Jitter, Backoff, Sequenzprüfung in `poller.js` | service | polling | RESEARCH "Pattern 3" |
| Gate samt zweiter Prüfung und Scroll-Schnappschuss | controller | event-driven | RESEARCH "Pattern 4" |
| Umhängen laufender Toasts zwischen Regionen | component | event-driven | UI-SPEC §9 |

## Metadaten

**Durchsucht:** `server/`, `src/{data,app,board,task,ui,pages}`, `styles/`, HTML, `test/`, `tools/`
**Datum:** 2026-12-29
