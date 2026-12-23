# Phase 4: Board, Tasks & Detail - Pattern Map

**Mapped:** 2026-12-23
**Files analyzed:** 22 neue/geänderte Dateien
**Analogs found:** 19 / 22

## File Classification

| Neue/geänderte Datei | Rolle | Data Flow | Nächster Analog | Match |
|---|---|---|---|---|
| `src/pages/board.js` | page-entry | request-response | `src/pages/contacts.js` | exact |
| `src/board/controller.js` | controller | event-driven (repo-Ereignisse) | `src/app/contacts/controller.js` | role-match |
| `src/board/render.js` | component | transform | `src/app/contacts/controller.js` (Zeilenrendering mit `h()`) + `src/app/contacts/avatar.js` | role-match |
| `src/board/due.js`, `progress.js`, `order.js` | utility (rein) | transform | `src/app/contacts/group.js`, `avatar.js` | role-match |
| `src/task/dialog.js` | controller | request-response + History | `src/ui/dialog.js` + Kontakt-Dialog im `contacts/controller.js` | role-match |
| `src/task/form.js` | component | CRUD | Kontaktformular (`contacts/controller.js`) + `src/ui/form-errors.js` | role-match |
| `src/task/image-pipeline.js` | utility | file-I/O, transform | kein Analog | none |
| `src/task/lightbox.js`, `src/task/archive.js` | component | CRUD | `src/ui/dialog.js` | partial |
| `src/task/delete-queue.js` | service (rein) | event-driven | `src/app/contacts/actions.js` (`undoDelete`) | role-match |
| `src/app/default-labels.js` | service | batch/seed | `src/app/demo/seed.js`, `seedDefaultColumns` in `src/data/defaults.js` | role-match |
| `src/ui/toast.js` (Änderung: `onClose`) | component | event-driven | sich selbst | exact |
| `tools/csp.mjs` + alle `*.html` (`blob:`) | config | n/a | `test/unit/csp.test.mjs` erzwingt Gleichheit | exact |
| `board.html`, `src/i18n/de.js`, `en.js`, `styles/components/board.css`, `task-dialog.css` | markup/config/css | n/a | `contacts.html`, `styles/components/contacts.css`, `dialog.css` | role-match |
| `test/unit/{due,board-render-logic,delete-queue,archive,default-labels,image-pipeline}.test.mjs` | test | unit | `test/unit/contacts-undo.test.mjs` | exact |
| `test/e2e/{board,task-dialog,attachments}.spec.js` | test | e2e | `test/e2e/contacts.spec.js` + `helpers.js` | exact |

## Pattern Assignments

### `src/pages/board.js` (page-entry)
**Analog:** `src/pages/contacts.js` (Zeilen 1-12), 1:1 kopieren, `initContacts` durch `initBoard` ersetzen, vorher `ensureDefaultLabels(repo)`:
```js
// @ts-check
import { bootPage } from '../app/boot-page.js';
import { openRepository } from '../data/index.js';
import { initContacts } from '../app/contacts/controller.js';

bootPage({
  guard: 'protected',
  async onReady({ account, gateway }) {
    const repo = await openRepository(account.id);
    await initContacts({ repo, gateway, root: document });
  },
}).catch((err) => console.error(err));
```

### `src/task/delete-queue.js` (service, event-driven)
**Analog:** `src/app/contacts/actions.js` (Stil: `// @ts-check`, JSDoc, Repository injiziert, DOM-frei) und Test `test/unit/contacts-undo.test.mjs` (Zeilen 1-25: `createMemoryRepository()`, `repo.columns.create`, `repo.tasks.create`, Fehler via `e.code === 'NOT_FOUND' || e.name === 'NotFoundError'`).
Kernentwurf steht in RESEARCH.md "Deferred-Delete-Queue"; Fallback-Pfad nutzt `repo.X.restoreDeleted(snapshot)` wie `undoDelete`.

### `src/ui/toast.js` (Änderung `onClose`)
**Aktueller Code** (Zeilen 31-42, 95-97): `close()` ist die einzige Schließstelle, Verdrängung passiert per `old.remove()`:
```js
const close = () => {
  clearTimeout(timer);
  if (!el.isConnected) return;
  ...
  el.remove();
```
```js
if (all.length > MAX_TOASTS) for (const old of [...all].slice(0, all.length - MAX_TOASTS)) old.remove();
return { close };
```
Änderung: Option `onClose(reason)`; in `close()` einmalig aufrufen (Guard per Flag) und im Verdrängungspfad den Callback des alten Toasts auslösen (Callback am Element hinterlegen, z. B. `WeakMap<Element, fn>`). Aktions-Toasts behalten bewusst keinen Timer (Zeilen 77-83).

### `src/task/dialog.js`, `lightbox.js`, `archive.js` (Dialoge)
**Analog:** `src/ui/dialog.js` (Zeilen 7-28). `openDialog(dialog, trigger)` merkt Trigger, `close` setzt Fokus nur wenn `trigger.isConnected`; `[data-dialog-close]` schließt per Delegation (Zeilen 38-42).
```js
export function openDialog(dialog, trigger) {
  if (trigger) triggers.set(dialog, trigger);
  bindClose(dialog);
  dialog.showModal();
}
```
Task-Dialog: Trigger per Selektor `[data-task-id=…] a` nachschlagen (Pitfall 6), Fokus-Fallback im Controller. `cancel`-Handler nur bei `event.target === taskDialog`.

### `src/board/render.js` / `src/task/form.js` (Rendering, Formular)
**Analog:** `h()`/`icon()` aus `src/ui/dom.js` (`h(tag, attrs, ...children)`, `icon(name, {size})`), nie `innerHTML`. Avatar-Logik aus `src/app/contacts/avatar.js`: `hueFor(id)` (1..6), `initials(name)`. Formularfehler: `validate`, `showErrors`, `clearErrors`, `fromValidationError` aus `src/ui/form-errors.js`; Ansagen `announce(message)` aus `src/ui/announcer.js`; Toast `toast(msg, {actionLabel, onAction})`.

### `src/task/image-pipeline.js`
Kein Analog. Planer verwendet RESEARCH.md Pattern 7 (Magic-Byte-Sniffing, `createImageBitmap`, Canvas, `blob.type`-Prüfung, Safari-JPEG-Fallback, sequenziell).

### Tests
**Unit-Analog:** `test/unit/contacts-undo.test.mjs`: `node:test` + `assert/strict`, `createMemoryRepository` aus `src/data/index.js`, `setup()`-Helfer, `try/finally` mit Repo-Schließen.
**E2E-Analog:** `test/e2e/contacts.spec.js`: `beforeEach` mit `page.goto('/login')` + `clearAll(page)`, Viewport 1280x800, Gast-Login per Button "Als Gast fortfahren", IDB-Lesehelfer per `page.evaluate` auf `indexedDB.open('join-guest')`. `collectNetwork(page)` aus `test/e2e/helpers.js` (CSP-Verstöße, Fremd-Requests; `blob:` darf nicht als fremd gelten, `data:` wird bereits ausgenommen) in Board-/Anhang-Specs einsetzen. Erst `grep -rn "startsWith('data:')" test/e2e/helpers.js` und dort `blob:` ergänzen.

## Shared Patterns

### Datenzugriff nur über Repository
**Quelle:** `openRepository(account.id)` (`src/data/index.js`). Keine direkten IDB-Zugriffe in UI; Änderungen via `repo.tasks.update(id, {version, ...})`, `ConflictError` abfangen.

### `// @ts-check` + JSDoc in jeder Datei, DOM-freie Logik getrennt
**Quelle:** `src/app/contacts/{actions,avatar,group}.js`. Reine Module (`due`, `progress`, `delete-queue`, `image-pipeline`-Sniffing) ohne DOM, damit `node --test` sie abdeckt.

### Ansagen und Undo
**Quelle:** `src/ui/announcer.js` (`announce`), `src/ui/toast.js`. Jede Mutation (Quick-Add, Archivieren, Löschen) wird angesagt.

### i18n
Jeder neue Key in `src/i18n/de.js` und `en.js` (Paritätstest `test/unit/i18n.test.mjs`); Texte via `t()`, Datum/Plural via `fmtDate`, `plural`.

### Sicherheit/CSP
Keine Inline-Styles, keine neuen Hex-Literale, nur `blob:` zu `img-src` ergänzen (`tools/csp.mjs`, dann alle HTML-Metas gleich; `test/unit/csp.test.mjs` ist Gate).

## No Analog Found

| Datei | Rolle | Data Flow | Grund |
|---|---|---|---|
| `src/task/image-pipeline.js` | utility | file-I/O | keine Bildverarbeitung vorhanden, RESEARCH Pattern 7 nutzen |
| Kanban-Board-Rendering/Spaltenlayout (`board.css`) | css | n/a | nur Kontaktliste/Cards vorhanden, `styles/components/card.css`/`chip.css` als Token-Quelle |
| ObjectUrlScope | utility | file-I/O | neu, RESEARCH Pattern 8 |

## Metadata

**Analog-Suchbereich:** `src/`, `test/`, `styles/`, `tools/`
**Gelesene Dateien:** `pages/contacts.js`, `ui/{dialog,toast,dom}.js`, `app/contacts/{actions,avatar}.js`, `test/unit/contacts-undo.test.mjs`, `test/e2e/{helpers,contacts.spec}.js`
**Extraktionsdatum:** 2026-12-23
