# Phase 3: Shell, Auth & Kontakte - Pattern Map

**Mapped:** 2026-12-22
**Files analyzed:** 34 (neu oder geändert)
**Analogs found:** 30 / 34

## File Classification

| Neue/geänderte Datei | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `login.html`, `signup.html` | page (public-only) | request-response | `index.html` | exact (Skelett) |
| `dashboard.html`, `board.html`, `contacts.html`, `help.html`, `settings.html` | page (protected, Shell) | request-response | `index.html` | role-match |
| `privacy.html`, `imprint.html` | page (Platzhalter) | static | `index.html` | exact |
| `index.html` (geändert: guard root) | page | request-response | sich selbst | exact |
| `src/boot/guard.js` | boot (classic) | request-response | `src/boot/theme-init.js` | exact |
| `src/app/auth/password.js` | utility | transform | keiner (RESEARCH Pattern 1) | none |
| `src/app/auth/registry.js` | service | CRUD | `src/data/index.js` + `src/data/idb-engine.js` + `src/data/migrations.js` | role-match |
| `src/app/auth/session.js` | utility | request-response | `src/app/prefs.js` (Storage-Zugriff, Whitelist) + `theme-init.js` | role-match |
| `src/app/auth/gateway.js` (AuthError, typedef) | model | n/a | `src/data/errors.js` | exact |
| `src/app/auth/local-gateway.js` | service | CRUD | `src/data/index.js` (`openRepository`, `dbName`) | role-match |
| `src/app/demo/demo-de.js`, `demo-en.js`, `seed.js` | utility | batch | `src/data/defaults.js` + `src/i18n/de.js` | role-match |
| `src/app/shell.js` | component | event-driven | `src/main.js` (boot/Listener) | role-match |
| `src/app/boot-page.js` | utility | event-driven | `src/main.js` `boot()` (Z. 18-45) | exact |
| `src/app/contacts/group.js`, `avatar.js` | utility | transform | `src/data/fractional-index.js` (reine Funktionen) | role-match |
| `src/app/contacts/controller.js` | controller | CRUD | `src/main.js` + `src/ui/toast.js`/`dialog.js` | role-match |
| `src/ui/form-errors.js` | component | event-driven | `src/ui/dom.js` (`h`) + `src/ui/announcer.js` | role-match |
| `src/pages/login.js`, `signup.js`, `contacts.js`, `protected.js` | entry | request-response | `src/main.js` | exact |
| `src/i18n/de.js`, `en.js` (erweitert) | config | n/a | sich selbst | exact |
| `styles/components/nav.css`, `shell.css`, `auth.css`, `contacts.css`, `error-summary.css` | style | n/a | `styles/components/avatar.css` | exact |
| `styles/components/avatar.css` (`data-size="80"`) | style | n/a | sich selbst | exact |
| `styles/index.css` (Imports) | config | n/a | sich selbst | exact |
| `public/icons/icons.svg` + `scripts/build-icons.mjs` | asset | n/a | sich selbst | exact |
| `scripts/serve.mjs` (ALLOW erweitert) | config | request-response | sich selbst | exact |
| `tools/contrast-pairs.mjs` (neue Paare) | config | n/a | sich selbst | exact |
| `test/unit/auth-password/gateway/session.test.mjs` | test | transform | `test/unit/repository-memory.test.mjs` | role-match |
| `test/unit/contacts-group/avatar/undo.test.mjs`, `demo-seed.test.mjs` | test | transform | `test/unit/repository-memory.test.mjs` | role-match |
| `test/unit/shell-markup.test.mjs` | test | file-I/O | `test/unit/html-rules.test.mjs` | exact |
| `test/unit/serve.test.mjs` (erweitert) | test | request-response | sich selbst | exact |
| `test/e2e/auth.spec.js`, `contacts.spec.js` | test | request-response | `test/e2e/smoke.spec.js`, `repository-idb.spec.js` | role-match |
| `test/e2e/helpers.js` (`loginAsGuest`, `signUp`) | test util | request-response | sich selbst (`gotoClean`) | exact |
| `test/e2e/a11y.spec.js`, `network.spec.js` (erweitert) | test | request-response | sich selbst | exact |

## Pattern Assignments

### Alle neuen HTML-Seiten (page, request-response)

**Analog:** `index.html` (Z. 1-27). Das Skelett ist durch `test/unit/html-rules.test.mjs` und den CSP-Meta-Test erzwungen, Meta-Zeile 1:1 kopieren, nicht abtippen.

**Head-Reihenfolge** (index.html Z. 3-18):
```html
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'">
<meta name="color-scheme" content="dark light">
<meta name="app" content="join">
<title data-i18n="app.name">Join</title>
<script src="/src/boot/theme-init.js"></script>
<link rel="preload" href="/public/fonts/manrope-latin-wght.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles/index.css">
<!-- icons/manifest wie index.html -->
<script type="module" src="/src/main.js"></script>
```
Neu: `<meta name="guard" content="protected|public-only|root">` und `<script src="/src/boot/guard.js"></script>` direkt NACH theme-init.js und VOR dem ersten `<link rel="stylesheet">` (Test: theme-init ist erstes `<script>`, vor Stylesheet).

**Body-Regeln** (index.html Z. 19-26, vom Test erzwungen): `<body>` direkt gefolgt von `<a class="skip" href="#main" data-i18n="skip.toContent">`; genau ein `<h1>`; `id="main"`; `<div id="announcer" class="visually-hidden" role="status" aria-live="polite">`; keine `style=`, `on*=`, Inline-Script, Fremd-URLs; Links ohne `.html`; Auth-/App-Seiten ohne `noindex`.
Shell-Seiten zusätzlich `<div id="toasts">` (toast.js sucht `getElementById('toasts')`).

---

### `src/boot/guard.js` (boot, request-response)

**Analog:** `src/boot/theme-init.js` (Z. 1-21): klassisches, blockierendes Script, IIFE, try/catch um Storage, schreibt nichts außer Redirect/Data-Attribut.
```js
// Klassisches, blockierendes Script: als erstes Script im <head>, ohne defer/async, kein type=module.
(() => {
  const root = document.documentElement;
  try {
    const theme = localStorage.getItem('join.theme');
    if (theme === 'dark' || theme === 'light') root.dataset.theme = theme;
  } catch {
    // Storage gesperrt: Systemvorgabe, kein Fehler
  }
})();
```
Übernehmen: IIFE + try/catch + Whitelist-Prüfung (`accountId` gegen `/^[a-z0-9-]{1,64}$/`, wie `ACCOUNT_ID_RE` in `src/data/index.js` Z. 18). Kein `export`, kein `import` (classic).

---

### `src/app/boot-page.js` und `src/pages/*.js` (entry, event-driven)

**Analog:** `src/main.js` `boot()` (Z. 1-45).
```js
import { initI18n, t } from './app/i18n.js';
import { initPrefs } from './app/prefs.js';
import { initDialogs } from './ui/dialog.js';
import { initMenus } from './ui/menu.js';
import { announce } from './ui/announcer.js';
import { installStorageNotice } from './app/storage-notice.js';

async function boot() {
  await initI18n();
  installStorageNotice(window);
  initPrefs(document);
  initDialogs(document);
  initMenus(document);
  document.addEventListener('themechange', (e) => { /* announce */ });
  document.addEventListener('localechange', (e) => {
    const { announcement, previous } = e.detail;
    announce(announcement, { lang: previous });
    /* dynamische Texte neu rendern (Pitfall 11) */
  });
}
boot().catch((err) => console.error(err));
```
Seiten-Entries: ein Aufruf `bootPage({ ... })`, `main.js` nicht mit Seitenlogik mischen.

---

### `src/app/auth/gateway.js` (model/Errors)

**Analog:** `src/data/errors.js` Z. 4-23: `Object.freeze`-Codes, Basisklasse mit `code`, Unterscheidung per `code` statt `instanceof`.
```js
export class RepositoryError extends Error {
  constructor(code, message, { cause } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = new.target.name;
    this.code = code;
  }
}
```
`AuthError` mit Codes `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `STORAGE`. Fehlerobjekte enthalten nie Eingabewerte (Passwort).

---

### `src/app/auth/registry.js` (service, CRUD, Registry-DB `join-accounts`)

**Analog:** `src/data/idb-engine.js` `openIdb` (Z. 73-107) + `IdbEngine(db, { defs })` (Z. 134-150) + `migrations.js` (Z. 13-33).
```js
export function openIdb(name, { migrations = MIGRATIONS, onBlocked, onClosed } = {}) { /* ... */ }
export class IdbEngine {
  constructor(db, { defs = STORE_DEFS } = {}) { this.db = db; this.defs = defs; }
  tx(storeNames, mode, fn) { return runTx(this.db, storeNames, mode, (tx) => fn(makeStores(tx, storeNames, this.defs))); }
}
```
Migration der Registry als eigenes Array (nicht `MIGRATIONS` der Konto-DBs anfassen), Muster aus `migrations.js` Z. 22-30:
```js
function v1(db) {
  const store = db.createObjectStore('accounts', { keyPath: 'id' });
  store.createIndex('byEmail', 'emailNorm', { unique: true });
}
```
Store-API in der Tx: `get`, `put`, `delete`, `getAll`, `getAllByIndex(indexName, eq)` (Z. 109-132). E-Mail-Eindeutigkeit im selben readwrite-Tx prüfen (MemoryEngine kennt keine Unique-Indizes). Tests: `new MemoryEngine(ACCOUNT_DEFS)` (analog `createMemoryRepository` in `src/data/index.js` Z. 14-16). `StorageUnavailableError` aus `openIdb` im Gateway auf `AuthError('STORAGE')` mappen.

---

### `src/app/auth/local-gateway.js` (service, CRUD)

**Analog:** `src/data/index.js` `dbName` + `openRepository` (Z. 18-48).
```js
const ACCOUNT_ID_RE = /^[a-z0-9-]{1,64}$/;
export function dbName(accountId) { /* ValidationError bei Fehlformat */ return `join-${accountId}`; }
export async function openRepository(accountId, { requestPersistence = true } = {}) { /* ... */ }
```
signUp: `createId()` aus `src/data/schema.js`, Registry-put, dann `openRepository(id)`, `seedDefaultColumns(repo, [t('column.default.todo'), ...inProgress, ...awaitFeedback, ...done])` (`src/data/defaults.js` Z. 12-17: exakt 4 nicht-leere Strings, atomar, idempotent), danach `repo.contacts.create({ name, email })` + `repo.meta.set('selfContactId', id)`. Gast: `openRepository('guest')`.

---

### `src/app/demo/seed.js` (utility, batch)

**Analog:** `src/data/defaults.js` (Idempotenz via `meta`-Flag, Ergebnis nur über öffentliche Repository-API). Reihenfolge laut RESEARCH Pattern 7: Spalten, Labels, Kontakte, Tasks, zuletzt `repo.meta.set('demoSeeded', ...)`. Dynamischer Import je Sprache: `await import('./demo-de.js')`. Mutex: `navigator.locks.request('join-seed-guest', ...)` mit Fallback ohne Locks.

---

### `src/ui/form-errors.js` (component, event-driven)

**Analogs:** `src/ui/dom.js` `h()` (Z. 13-25; verbietet `style`, `on*`, `innerHTML`) und `src/ui/announcer.js` für Statusansagen.
```js
const el = h('div', { class: 'toast' }, h('p', {}, message), h('div', { class: 'toast-actions' }, buttons));
```
Aufbau mit `h()`: `div.error-summary[role=alert][tabindex=-1]`, `h2`, Link-Liste `href="#feld-id"`. `h`-Attribute `true` wird als leeres Attribut gesetzt, `false/null/undefined` entfallen (für `aria-invalid`, `aria-busy` String `'true'` nutzen). Reine Regel-Funktion `validate(values, rules) -> [{ field, code }]` getrennt vom DOM-Teil (node:test). `ValidationError.fields` (`{ field, code }`, `src/data/errors.js` Z. 49-55) 1:1 auf Feldfehler mappen.

---

### `src/app/contacts/controller.js` (controller, CRUD)

**Analogs:** `src/ui/dialog.js` (Z. 10-24, 27-41), `src/ui/toast.js` (Z. 23-91), `src/app/storage-notice.js` (Z. 33-47).

Dialog-Öffnen und Fokusrückgabe:
```js
export function openDialog(dialog, trigger) {
  if (trigger) triggers.set(dialog, trigger);
  bindClose(dialog);
  dialog.showModal();
}
// close-Handler: trigger.focus() -> Zeilenfokus erst nach dialog.close() per Microtask setzen (Pitfall 6)
```
Undo-Toast (toast.js Z. 23-49): mit `actionLabel` kein Auto-Timeout, MAX_TOASTS 3, `onAction` dann `close()`:
```js
toast(t('toast.contactDeleted'), { actionLabel: t('action.undo'), onAction: () => repo.contacts.restoreDeleted(snap) });
```
Datenebene: `repo.contacts.{list,get,create,update,delete,restoreDeleted}` (`repository.js` Z. 104, 415); `update` braucht `version`; `delete` liefert `DeleteSnapshot`. Fehlerbehandlung: `reportStorageError(err)` aus `storage-notice.js` zuerst, dann `ConflictError` (neu laden), `ValidationError` (Feldfehler). Live-Update: `repo.addEventListener('change', e => e.detail.remote ...)` (Muster `repository-memory.test.mjs` Z. 36).

---

### `src/app/contacts/group.js`, `avatar.js` (utility, transform)

**Analog:** `src/data/fractional-index.js` (reine, DOM-freie Funktionen mit `// @ts-check`, direkt per node:test importierbar). Code-Vorlage steht in RESEARCH Pattern 8 (`initialOf`, `groupContacts`, `hueFor` FNV-1a, `initials`). Kein Top-Level-Zugriff auf Browser-Globals (Datenschicht-Konvention, `src/data/index.js` Z. 2).

---

### `styles/components/*.css` (neu) und `avatar.css` (Erweiterung)

**Analog:** `styles/components/avatar.css`: jede Datei wickelt sich in `@layer components { ... }`, natives Nesting, nur Token-Variablen, keine Hex-Literale (`css-rules.test.mjs`), `@media (forced-colors: active)` je Komponente.
```css
@layer components {
  .avatar {
    inline-size: 32px; block-size: 32px;
    &[data-size="40"] { inline-size: 40px; block-size: 40px; }
    &[data-hue="1"] { background: var(--avatar-1); }
    @media (forced-colors: active) { border: 1px solid CanvasText; }
  }
}
```
Neu: `&[data-size="80"]` (Schrift `--fs-display`/28px). Neue Dateien in `styles/index.css` importieren, neue Farbpaare sofort in `tools/contrast-pairs.mjs`.

---

### `scripts/serve.mjs` (config)

**Analog:** sich selbst, Z. 22-26:
```js
const ALLOW = [
  /^\/(index|styleguide)\.html$/,
  /^\/(favicon\.ico|manifest\.webmanifest)$/,
  /^\/(public|src|styles|legal)\//,
];
```
Erweitern auf `/^\/(index|styleguide|login|signup|dashboard|board|contacts|help|settings|privacy|imprint)\.html$/`. Extensionslose Pfade lösen sich über Z. 53 auf, 301 von `.html` Z. 46-50 erhält `url.search`.

---

### Tests

**Unit-Analog:** `test/unit/repository-memory.test.mjs` (Z. 1-29): `node:test` + `node:assert/strict`, `createMemoryRepository()`, Repos im `finally` schließen. Gateway-Tests mit `MemoryEngine(ACCOUNT_DEFS)` und PBKDF2-Iterationen per Konstante überschreibbar.

**HTML/Drift-Analog:** `test/unit/html-rules.test.mjs` Z. 5-19:
```js
const pages = readdirSync(root).filter((f) => f.endsWith('.html'));
const html = Object.fromEntries(pages.map((f) => [f, readFileSync(new URL(f, root), 'utf8')]));
const each = (name, fn) => test(name, () => { for (const [f, s] of Object.entries(html)) fn(f, s); });
```
`shell-markup.test.mjs` nutzt dasselbe `each`-Muster (Shell-Block extrahieren, `aria-current`/`<title>` normalisieren, Gleichheit; genau ein `aria-current="page"`).

**Serve-Analog:** `test/unit/serve.test.mjs` Z. 13-25 (`createAppServer`, Port 0, `raw(path)`) und Z. 43-49 (Schleife über Pfade, Header prüfen). Neue Fälle: 200 je Seite, 301 von `.html` mit erhaltener Query, 404 Unbekanntes.

**E2E-Analog:** `test/e2e/helpers.js`: `collectNetwork(page)` (vor Navigation; sammelt Fremd-Requests, CSP-Verstöße, Konsolenfehler, `finish()`), `gotoClean(page, path)`. Neu `loginAsGuest(page)`, `signUp(page, ...)`; `gotoClean` muss IndexedDB `join-*` und beide Storages leeren (prüfen). `BASE = http://127.0.0.1:4173`.

## Shared Patterns

### XSS-sicheres Rendering
**Quelle:** `src/ui/dom.js` Z. 13-25. **Gilt für:** alle dynamischen Texte (Kontaktname, E-Mail, Konto-Name). Nur `h()`/`textContent`, nie `innerHTML`; `h` wirft bei `style`/`on*`. Namen nie als `data-i18n`. `mailto:` per `'mailto:' + encodeURIComponent(email).replace('%40','@')`.

### Speicherfehler-Behandlung
**Quelle:** `src/app/storage-notice.js` Z. 33-58. **Gilt für:** Login, Signup, Gast, Kontakte. `installStorageNotice(window)` im gemeinsamen Boot, `reportStorageError(err)` im catch; Registry-Fehler zusätzlich im Formular als `error.storage`.

### Fehler-Codes statt instanceof
**Quelle:** `src/data/errors.js`. **Gilt für:** `AuthError`, alle catch-Blöcke (`err.code === 'CONFLICT'`).

### Boot, Prefs, Menüs, Dialoge
**Quelle:** `src/main.js` Z. 18-43, `src/ui/menu.js` (`.menu[popover]`, Position per `style.setProperty`, erstes `.menu-item` bekommt Fokus), `src/ui/dialog.js` (`dialog.dialog`, `button[data-dialog-open]`, `[data-dialog-close]`). `initPrefs` nimmt nur den ersten `[data-pref]`-Satz pro Seite.

### Modul-Konvention
`// @ts-check` am Dateikopf, JSDoc-Typen, Datenschicht-Module ohne Top-Level-Browser-Globals (node-importierbar), Kommentare deutsch.

### Session/Prefs-Storage
**Quelle:** `src/app/prefs.js` Z. 8-16: Zugriff in try/catch, Whitelist-Validierung, `null` bei gesperrtem Storage. Gilt für `session.js` (`join.session`, `join.nav`, `join.flash`).

## No Analog Found

| Datei | Role | Data Flow | Grund |
|---|---|---|---|
| `src/app/auth/password.js` | utility | transform | Keine Krypto im Repo; RESEARCH Pattern 1 (PBKDF2-SHA256, 600 000, `equalBytes`) verwenden |
| `src/app/shell.js` (Nav-Fokus-Marker, `pageshow`/`storage`-Listener) | component | event-driven | Keine Seitenwechsel-/Multi-Tab-Logik vorhanden; RESEARCH Pattern 2-4, Pitfall 3 |
| `src/app/demo/demo-de.js`, `demo-en.js` (Inhalte) | data | batch | Keine Fixtures; RESEARCH Pattern 7 |
| `test/e2e/auth.spec.js`, `contacts.spec.js` (Tastaturfluss, Mobile-Viewport) | test | request-response | Nächster Analog `test/e2e/keyboard.spec.js`/`layout.spec.js` nur teilweise passend |

## Metadata

**Analog search scope:** `src/`, `styles/components/`, `scripts/`, `test/unit`, `test/e2e`, Root-HTML
**Files scanned:** ca. 20 gelesen (von 90 versionierten)
**Pattern extraction date:** 2026-12-22
