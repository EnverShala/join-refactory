# Phase 2: Domain & Datenschicht - Pattern Map

**Mapped:** 2026-12-22
**Files analyzed:** 22 (neu: 21, geändert: 3 davon i18n de/en, package.json optional)
**Analogs found:** 9 / 22 (Rest: kein Analog, weil `src/data/` die erste Datenschicht ist; dort gilt RESEARCH.md)

Der Bestand ist klein (Phase 1: UI-Grundlagen, i18n, Prefs, Test-Infrastruktur). Es gibt keine Repository-, IDB- oder Fehlerklassen-Vorbilder. Die Analoga liefern deshalb vor allem **Konventionen** (Datei-Header, JSDoc, Import-Stil, Test-Stil, Server-/CSP-/Lint-Grenzen). Die fachlichen Muster (Engine, Fractional Index, Contract-Suite) stehen als fertiger Code in `02-RESEARCH.md` und werden dort übernommen.

## File Classification

| Neue/geänderte Datei | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `src/data/errors.js` | utility (Fehlerklassen) | transform | `src/app/i18n.js` (Modulstil, reine Exporte) | konventions-match |
| `src/data/fractional-index.js` | utility (rein, DOM-frei) | transform | `src/app/i18n.js` (`interpolate`, `pluralKey`: reine Funktionen) | konventions-match |
| `src/data/schema.js` | utility (Validierung, Enums) | transform | `src/app/prefs.js` (`THEMES`-Whitelist + `includes`-Prüfung) | role-match |
| `src/data/repository.js` | service | CRUD + event-driven | kein Analog (RESEARCH Pattern 1, 2, 5, `moveTask`) | none |
| `src/data/idb-engine.js` | service (Adapter) | CRUD, file-I/O (Blob) | kein Analog (RESEARCH `runTx`, `openIdb`, `mapError`) | none |
| `src/data/memory-engine.js` | service (Adapter) | CRUD | kein Analog (RESEARCH `MemoryEngine`) | none |
| `src/data/migrations.js` | config/migration | batch | kein Analog (RESEARCH Pattern 3) | none |
| `src/data/storage.js` | service | request-response | `src/app/prefs.js` (try/catch um gesperrten Storage) | partial |
| `src/data/defaults.js` | utility | batch | kein Analog (RESEARCH Open Question 2) | none |
| `src/data/index.js` | provider/Fabrik | request-response | `src/app/i18n.js` (`LOADERS`-Whitelist, `initI18n`) | partial |
| `src/app/storage-notice.js` | component (UI-Bindeglied) | event-driven | `src/ui/toast.js` + `src/app/prefs.js` | role-match |
| `src/i18n/de.js`, `src/i18n/en.js` (ändern) | config | transform | sich selbst (`toast.*`-Schlüssel) | exact |
| `test/contract/cases.mjs` | test | request-response | `test/unit/i18n.test.mjs` (Fallstruktur) | partial |
| `test/contract/assert.mjs` | test (Shim) | transform | kein Analog | none |
| `test/contract/browser-runner.mjs` | test | request-response | `test/e2e/helpers.js` (`page.evaluate`-Muster) | partial |
| `test/unit/fractional-index.test.mjs` | test | transform | `test/unit/i18n.test.mjs` | exact |
| `test/unit/schema.test.mjs` | test | transform | `test/unit/i18n.test.mjs` | exact |
| `test/unit/repository-memory.test.mjs` | test | CRUD | `test/unit/ui-modules.test.mjs` (dynamischer Import, Stubs) | role-match |
| `test/unit/errors-map.test.mjs` | test | transform | `test/unit/i18n.test.mjs` | exact |
| `test/e2e/repository-idb.spec.js` | test | CRUD, event-driven | `test/e2e/theme.spec.js` + `test/e2e/helpers.js` | role-match |
| `package.json` (optional: Skript für Browsermatrix) | config | n/a | sich selbst | exact |

## Pattern Assignments

### `src/data/*.js` (alle Module: Konventionen)

**Analog:** `src/app/i18n.js`, `src/app/prefs.js`

**Datei-Header, JSDoc, Kommentarstil** (`src/app/i18n.js` Zeilen 1-2, `prefs.js` 1-3): Erste Zeile `// @ts-check`, danach eine deutsche Ein-Zeilen-Beschreibung. Kommentare deutsch (ohne Umlaute in Code-Kommentaren der Phase 1, z. B. "Storage gesperrt: Wahl gilt nur fuer diese Sitzung"), Bezeichner englisch.
```js
// @ts-check
// Schlanke i18n ohne Bibliothek. Kein Top-Level-Zugriff auf document/window/localStorage.
```
**Regel daraus:** Kein Top-Level-Zugriff auf `indexedDB`, `navigator`, `window`, `BroadcastChannel`, `document` in `src/data/*`. Alles in Funktionen, damit `import` in Node (`node:test`) funktioniert. Das gilt besonders für `index.js`.

**Import-Regel (hart, `tools/check-deps.mjs` Zeilen 49-54):** In `src/**/*.js` sind nur relative (`./`, `../`) oder root-absolute (`/…`) Importe erlaubt. Jeder `node:`-Import in `src/` bricht `npm run deps`.
```js
if (!/^(\.\.?\/|\/(?!\/))/.test(m[2])) errors.push(`${name}: unerlaubter Import "${m[2]}"`);
```
Importe immer mit Dateiendung `.js`: `import { h, icon } from './dom.js';`

**Lint-Grenzen (`eslint.config.js` 24-52):** Für `src/**/*.js` gelten `globals.browser`, `eqeqeq`, `no-var`, `no-eval`, `no-new-func` und Verbot von `innerHTML` & Co. Kein `process`/`Buffer`/`node:`-Global in `src/data`. `structuredClone`, `BroadcastChannel`, `crypto`, `Blob`, `indexedDB` sind in `globals.browser` enthalten.

**Lazy-Whitelist statt Nutzerwert** (`i18n.js` 6-10): Analog für `dbName(accountId)`: nie `accountId` ungeprüft verwenden, Regex `^[a-z0-9-]{1,64}$` (RESEARCH Security).
```js
/** Whitelist-Map statt Template-String: nie import() mit Nutzerwert. */
const LOADERS = {
  de: () => import('../i18n/de.js'),
  en: () => import('../i18n/en.js'),
};
```

---

### `src/data/errors.js` (utility, transform)

**Analog:** kein Fehlerklassen-Vorbild. Stil von `src/app/i18n.js` (benannte Exporte, JSDoc).

**Vorgabe aus CONTEXT D-09 / RESEARCH:** `RepositoryError extends Error` mit `code` (`'NOT_FOUND'`, `'CONFLICT'`, `'VALIDATION'`, `'QUOTA'`, `'STORAGE_UNAVAILABLE'`), `name` gesetzt, `cause` über `{ cause }`-Option, `ValidationError.fields`, `StorageUnavailableError.reason`, `ConflictError.currentVersion`. Tests und UI prüfen über `err.code`, nie `instanceof` (RESEARCH Contract-Suite). `reportStorageError` in `storage-notice.js` verwendet `err.code === 'QUOTA'` / `'STORAGE_UNAVAILABLE'` und `err.reason`, die Codes sind dort bereits festgelegt.

---

### `src/data/fractional-index.js` (utility, transform)

**Analog:** `src/app/i18n.js` (reine, DOM-freie Funktionen mit JSDoc, direkt in Node importierbar).

**Übernehmen:** der vollständige, bereits lokal verifizierte Port in `02-RESEARCH.md` Abschnitt "Fractional Index" (Zeilen 304-431). Exporte: `keyBetween`, `keysBetween`. Nicht neu schreiben. Referenzwerte für den Unit-Test stehen in RESEARCH Zeile 302.

---

### `src/data/schema.js` (utility, transform)

**Analog:** `src/app/prefs.js` Zeilen 5-16 (exportierte Whitelist-Konstante plus defensive Prüfung).
```js
export const THEMES = ['dark', 'light', 'system'];
// ...
return v !== null && THEMES.includes(v) ? v : null;
```
**Übernehmen:** Enums als exportierte Arrays (`PRIORITIES = ['urgent','medium','low']`, Anhang-Typen-Whitelist), Prüfung per `includes`, unbekannte Felder ablehnen (`Object.hasOwn`, Prototype-Pollution-Schutz, RESEARCH Security). `validate()` bleibt synchron (Pitfall 1).

**Fehlermeldungen:** Keine übersetzten Texte im Repository. `ValidationError.fields` trägt Feldnamen und Codes; i18n bleibt im UI (Konvention: Schlüssel wie `error.email` im Dictionary).

---

### `src/data/storage.js` (service, request-response)

**Analog:** `src/app/prefs.js` Zeilen 9-16 und 29-33: try/catch um potenziell gesperrten Storage, stille Degradierung statt Wurf.
```js
try {
  localStorage.setItem(KEY.theme, value);
} catch {
  // Storage gesperrt: Wahl gilt nur fuer diese Sitzung
}
```
**Übernehmen:** `storageStatus()` und `requestPersistence()` aus RESEARCH (Zeilen 605-611, Pattern 4). `navigator.storage` defensiv (`globalThis.navigator?.storage`), `persist()` nicht awaiten, `catch {}` ohne Fehlervariable wie in Phase 1.

---

### `src/data/index.js` (Fabrik: `openRepository`, `createMemoryRepository`)

**Analog:** `src/app/i18n.js` `initI18n` (Zeilen 108-115): asynchrone Initialisierung mit Whitelist, kein Top-Level-Seiteneffekt.

**Übernehmen:** `dbName(accountId)` mit Regex-Validierung; `openRepository` fängt fehlendes/blockiertes `indexedDB` und wirft `StorageUnavailableError('unavailable')` (RESEARCH Pitfall 12). `createMemoryRepository()` bekommt standardmäßig **keinen** BroadcastChannel (Pitfall 11), sonst hält Node den Prozess offen.

---

### `src/data/repository.js`, `idb-engine.js`, `memory-engine.js`, `migrations.js`, `defaults.js`

**Kein Analog im Bestand.** Planer nimmt RESEARCH.md:
- Engine-Schnittstelle, Tx-Semantik: Pattern 1, 2 (Zeilen 194-202)
- `runTx`, `mapError`: Zeilen 435-472
- `openIdb` mit `migrations`-Parameter, `versionchange`, `blocked`: Zeilen 474-498
- `MemoryEngine`: Zeilen 500-518 (Index-Sortierung nach Code-Unit, dann `id`)
- `moveTask` samt Rebalancing-Randfall: Zeilen 520-542
- Event-Fassade: `Repository extends EventTarget`, `change` nur nach `oncomplete` (Pattern 5)

**Einzige Bestands-Analogie für das Event-Muster** (`src/app/prefs.js` Zeile 34, `i18n.js` Zeile 136): Ereignisse werden mit `CustomEvent` und `detail` gefeuert:
```js
document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: value } }));
```
Für das Repository analog `this.dispatchEvent(new CustomEvent('change', { detail: { entity, op, id } }))` (`CustomEvent` ist in Node global, Pitfall-frei).

---

### `src/app/storage-notice.js` (UI-Bindeglied, event-driven)

**Analog:** `src/ui/toast.js` (Aufruf-API) und `src/app/prefs.js` (Dünne App-Schicht, die `ui/*` und `i18n` verbindet).

**Imports-Pattern** (`toast.js` 1-3): relative Importe, `t` aus `../app/i18n.js`; von `src/app/` aus entsprechend:
```js
// @ts-check
import { toast } from '../ui/toast.js';
import { t } from './i18n.js';
```
**Toast-Aufruf** (`toast.js` 19-23): `toast(message, { actionLabel, onAction, duration })`. Ohne `actionLabel` schließt der Toast nach mindestens `MIN_DURATION = 8000` ms automatisch; mit `actionLabel` nie automatisch. Für `QuotaError` genügt der Aufruf ohne Aktion (Meldung bleibt 8 s, pausiert bei Hover/Fokus). Ohne `#toasts`-Region (z. B. Seite ohne Region) liefert `toast` `{ close() {} }` und wirft nicht.

**Übernehmen:** `reportStorageError(err)` aus RESEARCH Zeilen 592-600 (Rückgabe `true/false`).

**Testbarkeit (Muster aus `test/unit/ui-modules.test.mjs` 4-10):** Das Modul muss in Node ohne `document` importierbar sein. Deshalb kein Top-Level-DOM. In die `MODULES`-Liste der Tests ist es nicht aufzunehmen (liegt unter `src/app`), ein eigener Import-Test genügt (siehe `i18n.test.mjs` Zeilen 71-78 für den "importierbar in Node"-Test).

---

### `src/i18n/de.js` und `src/i18n/en.js` (ändern)

**Analog:** sie selbst. Struktur: `export default Object.freeze({ 'key': 'Text', ... })`, flache Punkt-Schlüssel, Gruppen (`toast.*`, `announce.*`).
```js
  'toast.dismiss': 'Meldung schließen',
  'toast.taskDeleted': 'Aufgabe gelöscht.',
```
**Neue Schlüssel (paarweise in beiden Dateien):** `storage.quota.message`, `storage.unavailable.unavailable`, `storage.unavailable.closed`, `storage.unavailable.version-downgrade`, `storage.unavailable.blob-unsupported`.

**Bestehende Tests, die erfüllt sein müssen** (`test/unit/i18n.test.mjs`):
- Zeilen 12-14: identische Schlüsselmengen de/en
- Zeilen 16-18: kein `<` oder `>` in Werten (kein HTML)
- Zeilen 20-22: gleiche `{platzhalter}` je Schlüssel
- Zeilen 24-31: `.one` und `.other` nur paarweise. Achtung: ein Schlüssel `storage.unavailable.one`-artig ist zu vermeiden; die oben gewählten Namen kollidieren nicht.

Optional: `storage.quota.message` in die Pflicht-Schlüssel-Liste des Tests (Zeile 34) aufnehmen.

---

### `test/unit/fractional-index.test.mjs`, `schema.test.mjs`, `errors-map.test.mjs` (test, transform)

**Analog:** `test/unit/i18n.test.mjs` (exakt).

**Imports und Stil** (Zeilen 1-8):
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  interpolate, translate, pluralKey, formatDate, formatNumber, LOCALES,
} from '../../src/app/i18n.js';
```
Flache `test('Beschreibung deutsch', () => { ... })`-Aufrufe, `assert.equal/deepEqual/throws`, kein `describe`. Dateiendung `.test.mjs` (Glob in `package.json`: `node --test "test/unit/**/*.test.mjs"`).

**Ausnahme-Muster** (Zeilen 44-53): Konsolen-Warnungen gezielt stubben und im `finally` zurücksetzen. Dasselbe für `errors-map.test.mjs` mit `new DOMException('x', 'QuotaExceededError')` (in Node global verfügbar).

---

### `test/unit/repository-memory.test.mjs` (test, CRUD)

**Analog:** `test/unit/ui-modules.test.mjs` (dynamischer Import, Aufräumen mit `finally`) plus RESEARCH Zeilen 559-563 für die Schleife über die Fälle.
```js
import { test } from 'node:test'; import nodeAssert from 'node:assert/strict';
import { cases } from '../contract/cases.mjs';
import { createMemoryRepository } from '../../src/data/index.js';
const assert = { ...nodeAssert, rejectsCode: async (fn, code) => nodeAssert.rejects(fn, (e) => e.code === code) };
for (const c of cases) test(c.name, () => c.run({ create: async () => createMemoryRepository(), assert }));
```
Vorbild für die Schleife mit je einem `test()` pro Eintrag: `ui-modules.test.mjs` Zeilen 6-10 (`for (const name of MODULES) test(...)`).

---

### `test/contract/cases.mjs`, `assert.mjs`, `browser-runner.mjs`

**Analog:** teilweise `test/e2e/helpers.js` Zeilen 56-72 (`page.evaluate` mit `import`/Browser-APIs in einer neutralen Seite; Rückgabe serialisierbarer Daten).

**Pflichtregeln aus RESEARCH:** `cases.mjs` ohne Imports (läuft in Node und Browser), Fälle `{ name, run({ create, assert }) }`, Fehler nur über `err.code`. `browser-runner.mjs` importiert `/src/data/index.js`, `/__contract/cases.mjs`, `./assert.mjs` und exportiert `runCase(name)` mit Rückgabe `{ ok, message }`. **Lint-Hinweis:** `test/**` bekommt `globals.node` (`eslint.config.js` 59-61), `test/e2e/**` zusätzlich `globals.browser`. `browser-runner.mjs` liegt in `test/contract/` und nutzt Browser-Globals (`indexedDB`, `crypto`, `Blob`): entweder `eslint.config.js` um `test/contract/**` mit `globals.browser` erweitern oder `/* global ... */`-Kommentar. Das ist ein konkreter Änderungspunkt für den Plan.

---

### `test/e2e/repository-idb.spec.js` (test, CRUD + event-driven)

**Analog:** `test/e2e/theme.spec.js` und `test/e2e/helpers.js`.

**Imports und Navigation** (`theme.spec.js` 1-2, `helpers.js` 44-48):
```js
import { test, expect } from '@playwright/test';
import { gotoClean } from './helpers.js';
// ...
await gotoClean(page, '/styleguide');
```
Navigation ohne volle URL (`baseURL` ist `http://127.0.0.1:4173`, siehe `playwright.config.js`), saubere URL `/styleguide` (Server leitet `.html` per 301 um). `gotoClean` wartet auf `networkidle`.

**Reload-Muster** (`theme.spec.js` 28-37): Wert schreiben, `await page.reload()`, Zustand erneut prüfen; Vorbild für DAT-05-Reload-Test.

**Init-Script und Fehlersammlung** (`theme.spec.js` 51-59): `page.addInitScript`, `page.on('pageerror'/'console')`, am Ende `expect(errors).toEqual([])`.

**Wichtige Randbedingungen (Bestand):**
- `playwright.config.js`: Standard nur `edge`; Firefox/WebKit nur mit `ALL_BROWSERS=1` (Zeilen 3-9). Keine Änderung nötig, Plan-Task für `npx playwright install firefox webkit` plus Matrixlauf.
- `fullyParallel: true`, `forbidOnly: true`: jeder Test hat eigenen Context, also isolierten IDB-Speicher. Trotzdem eindeutige DB-Namen `join-test-<uuid>`.
- `scripts/serve.mjs` Zeilen 22-26: Allowlist `/^\/(public|src|styles|legal)\//`. `src/data/*` wird ohne Änderung ausgeliefert, `test/contract/` **nicht** (und soll es nicht werden). Deshalb `page.route('**/__contract/**', ...)` mit `route.fulfill` (RESEARCH Zeilen 565-588). Der Server setzt `Content-Security-Policy` (`tools/csp.mjs`); `page.evaluate` ist davon nicht betroffen, dynamisches `import()` derselben Origin schon (`script-src 'self'`). `route.fulfill` erzeugt ein Response ohne den Server-Header; trotzdem erscheinen Modul-Skripte von `/__contract/...` als same-origin.
- Zwei-Tab-Tests: zwei `page`-Objekte aus demselben `context` (`context.newPage()`, vgl. `helpers.js` `readPixels`, Zeile 57).
- Toast-Test: `#toasts`-Region ist in `styleguide.html` (Zeile 207) vorhanden; `toast` und `reportStorageError` dort aufrufbar (`/src/...` dynamisch importieren). Assertion wie `theme.spec.js` Zeile 64: `await expect(page.locator('#announcer')).toContainText(...)`, hier `.toast`.

---

## Shared Patterns

### Null Laufzeitabhängigkeiten, nur relative Importe
**Quelle:** `tools/check-deps.mjs` 5-8, 49-54; `test/unit/check-deps.test.mjs`
**Gilt für:** alle `src/data/*.js`, `src/app/storage-notice.js`. `package.json` unverändert (`devDependencies` exakt gepinnt, Allowlist fest). Kein `fake-indexeddb`.

### Kein Top-Level-DOM/Browser-Zugriff (Node-importierbar)
**Quelle:** `src/app/i18n.js` Zeile 2; `test/unit/ui-modules.test.mjs` 6-10; `i18n.test.mjs` 71-78
**Gilt für:** alle `src/data/*`, `storage-notice.js`. Jedes Modul bekommt (falls sinnvoll) einen "importierbar in Node"-Test.

### Fehlerbehandlung bei gesperrtem Speicher: still degradieren, nie crashen
**Quelle:** `src/app/prefs.js` 29-33
```js
try { localStorage.setItem(KEY.theme, value); } catch { /* Storage gesperrt */ }
```
**Gilt für:** `storage.js` (`persist`, `estimate`), `index.js` (Zugriff auf `indexedDB`). Im Repository selbst gilt statt dessen: typisierte Fehler (D-09) und `mapError`.

### Ereignisse per CustomEvent mit `detail`
**Quelle:** `src/app/prefs.js` 34, `src/app/i18n.js` 136
**Gilt für:** Repository-`change`-Event (D-06).

### i18n-Schlüssel paarweise, ohne HTML, gleiche Platzhalter
**Quelle:** `test/unit/i18n.test.mjs` 12-31
**Gilt für:** neue `storage.*`-Schlüssel in `de.js`/`en.js`.

### Sicherheitsregeln (Lint)
**Quelle:** `eslint.config.js` 24-52 (`innerHTML` & Co. verboten, `eqeqeq`, `no-var`, `no-eval`)
**Gilt für:** alle Dateien unter `src/`. Rohtext im Repository speichern, Rendern nur über `textContent`/`h()` (`src/ui/dom.js`).

### Testkommandos
**Quelle:** `package.json` 5-15
`npm run test:unit` (Glob `test/unit/**/*.test.mjs`), `npm run test:e2e`, `npm run test:fast` (lint, contrast, deps, unit), `npm test`. Neue Tests müssen unter diese Globs fallen, `test/contract/*.mjs` sind absichtlich **keine** `*.test.mjs` und laufen nur über die zwei Runner.

## No Analog Found

| Datei | Role | Data Flow | Grund |
|---|---|---|---|
| `src/data/repository.js` | service | CRUD, event-driven | Erste Datenschicht im Projekt, nutze RESEARCH Pattern 1/2/5 und `moveTask` |
| `src/data/idb-engine.js` | service | CRUD, Blob-I/O | Kein IndexedDB-Code im Bestand, RESEARCH `runTx`/`openIdb`/`mapError` |
| `src/data/memory-engine.js` | service | CRUD | Neu, RESEARCH `MemoryEngine` |
| `src/data/migrations.js` | migration | batch | Neu, RESEARCH Pattern 3 und 14 |
| `src/data/defaults.js` | utility | batch | Neu, RESEARCH Open Question 2 (`meta.seeded`) |
| `test/contract/assert.mjs` | test shim | transform | Kein Browser-Assert im Bestand, ca. 25 Zeilen: `equal`, `deepEqual`, `ok`, `rejectsCode` |
| `src/data/errors.js` | utility | transform | Keine Fehlerklassen im Bestand, Vorgabe D-09 |

## Konkrete Änderungspunkte an Bestandsdateien (Planer beachten)

1. `src/i18n/de.js`, `src/i18n/en.js`: fünf neue `storage.*`-Schlüssel (paarweise).
2. `eslint.config.js`: `test/contract/**` benötigt Browser-Globals (oder Kommentar `/* global */` in `browser-runner.mjs`). `src/data/**` fällt bereits unter `src/**/*.js` mit Browser-Globals und braucht nichts.
3. `playwright.config.js`: keine Änderung nötig; Matrixlauf per `ALL_BROWSERS=1 npx playwright test test/e2e/repository-idb.spec.js`. Vorab `npx playwright install firefox webkit`.
4. `scripts/serve.mjs` und `tools/check-deps.mjs`: **nicht** ändern (Allowlist umfasst `/src/`; `typescript` bleibt außerhalb der Allowlist).
5. `test/unit/i18n.test.mjs` Zeile 34: optional `storage.quota.message` zu den Pflicht-Schlüsseln ergänzen.

## Metadata

**Analog search scope:** `src/`, `test/unit/`, `test/e2e/`, `scripts/`, `tools/`, Root-Konfigurationen (`package.json`, `eslint.config.js`, `playwright.config.js`)
**Files scanned:** ca. 70 (Git-Index), 14 vollständig gelesen
**Pattern extraction date:** 2026-12-22
