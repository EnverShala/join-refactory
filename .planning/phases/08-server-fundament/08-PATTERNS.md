# Phase 8: Server-Fundament - Pattern Map

**Mapped:** 2026-12-24
**Files analyzed:** 27 (neu/geändert)
**Analogs found:** 19 / 27 (8 ohne Code-Analog, Konfig-/Docker-Dateien aus RESEARCH.md)

Quelle der Dateiliste: `08-RESEARCH.md` (Recommended Project Structure, Pattern 1-7, Wave 0 Gaps). Keine CONTEXT.md.

## File Classification

| Neue/geänderte Datei | Rolle | Data Flow | Nächster Analog | Match |
|---|---|---|---|---|
| `scripts/serve.mjs` (ändern: `createStaticHandler` exportieren) | service/handler | request-response | sich selbst (Refactor Z. 68-120) | exact |
| `server/main.mjs` | entrypoint | request-response | `scripts/serve.mjs` (CLI-Guard Z. 122-125) | role-match |
| `server/app.mjs` | route/app | request-response | `scripts/serve.mjs` (HEADERS, 404/405-Antworten) | partial |
| `server/config.mjs` | utility (rein) | transform | `tools/check-deps.mjs` (`checkPkg`, Fehler sammeln) | role-match |
| `server/db/pool.mjs` | provider | CRUD | kein Analog | none |
| `server/db/migrate.mjs` | service | batch/file-I/O | `tools/check-deps.mjs` (`walk`/`readdir`, Pfade) | partial |
| `server/db/migrate-cli.mjs` | CLI | batch | `tools/check-deps.mjs` (Z. 77-85 CLI-Guard) | exact |
| `server/migrations/0001_init.sql` | migration | CRUD | kein Analog | none |
| `server/package.json`, `.npmrc`, Lockfile | config | – | Root `package.json` | role-match |
| `server/test/config.test.mjs` | test | transform | `test/unit/check-deps.test.mjs` | exact |
| `server/test/migrate-files.test.mjs` | test | file-I/O | `test/unit/serve.test.mjs` (tmpdir-Muster Z. 80-97) | role-match |
| `server/test/app.test.mjs` | test | request-response | `test/unit/serve.test.mjs` | role-match |
| `server/test/serve-combined.test.mjs` | test | request-response | `test/unit/serve.test.mjs` (before/after, `raw`, Port 0) | exact |
| `server/test/migrate.db.test.mjs` | test | CRUD | kein DB-Analog; Struktur `serve.test.mjs` | partial |
| `server/test/test-db.test.mjs` | test | CRUD | wie oben | partial |
| `server/test/helpers/test-db.mjs` | utility | CRUD | kein Analog (Skip-Muster neu) | none |
| `tools/run-server-tests.mjs` | CLI wrapper | batch | `tools/check-deps.mjs` CLI-Guard | role-match |
| `tools/check-deps.mjs` (ändern) | utility | transform | sich selbst | exact |
| `test/unit/check-deps.test.mjs` (erweitern) | test | transform | sich selbst | exact |
| `eslint.config.js` (ändern) | config | – | sich selbst (Z. 56-58) | exact |
| `package.json` Root (Skripte) | config | – | sich selbst | exact |
| `.gitignore` (ändern) | config | – | sich selbst | exact |
| `.gitattributes`, `.env.example`, `docker-compose.yml` | config | – | kein Analog | none |
| `server/test/*` Header-/CSP-Tests | test | request-response | `serve.test.mjs` Z. 33-49, 161-172 | exact |

## Pattern Assignments

### `scripts/serve.mjs` (Refactor, request-response)

Ziel: Callback aus `createServer(async (req,res) => {...})` herauslösen; `createAppServer` bleibt Export mit identischem Verhalten. `test/unit/serve.test.mjs` ist das Regressionsnetz und bleibt unverändert.

**Ist-Struktur** (Z. 68-72 und 116-120):
```js
export function createAppServer({ root = process.cwd() } = {}) {
  const ROOT = resolve(root);
  return createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { ...HEADERS, allow: 'GET, HEAD', 'content-type': 'text/plain; charset=utf-8' }).end('405');
      return;
    }
    try { /* ... Allowlist, Rewrite, readFile ... */
    } catch {
      res.writeHead(404, { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' }).end('404');
    }
  });
}
```
**Soll:** `export function createStaticHandler({ root = process.cwd() } = {}) { const ROOT = resolve(root); return async (req, res) => { ...unverändert... }; }` und `export function createAppServer(opts) { return createServer(createStaticHandler(opts)); }`.

**CLI-Guard, unverändert lassen** (Z. 122-125), weil `server/main.mjs` die Datei importiert und der Server nicht versehentlich starten darf:
```js
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173);
  createAppServer().listen(port, '127.0.0.1', () => console.log(`serve: http://127.0.0.1:${port}/`));
}
```
Wichtig: Der Handler verwendet `root` (Default `process.cwd()`); `server/main.mjs` muss `root` explizit aus `import.meta.url` (Repo-Root, `fileURLToPath(new URL('..', import.meta.url))`) setzen, nie `cwd` (Pitfall 8). `ALLOW` (Z. 23-28) schließt `/server/` bereits aus, nicht ändern. Abhängige Konsumenten: `playwright.config.js`, `tools/lighthouse-audit.mjs`, `test/e2e/{cls,columns,perf-inp}.spec.js`.

---

### `server/main.mjs` (entrypoint, request-response)

**Analog:** `scripts/serve.mjs` Z. 1-7 (Importstil) und 122-125 (Start nur als Entry).

**Import-Konvention:** `node:`-Präfix, ESM, relative Pfade mit Endung `.mjs`, CSP nur aus `tools/csp.mjs`:
```js
import { createServer } from 'node:http';
import { CSP } from '../tools/csp.mjs';
```
**Routing-Skizze** (RESEARCH Pattern 1):
```js
const api = getRequestListener(app.fetch);
const files = createStaticHandler({ root });
createServer((req, res) =>
  /^\/api(\/|$|\?)/.test(req.url) ? api(req, res) : files(req, res),
).listen(config.port, config.host);
```
Fehlerbehandlung: `ConfigError` fangen, auf stderr schreiben, `process.exitCode = 1` (gleiches Muster wie `check-deps.mjs` Z. 79-82, kein `process.exit()`, kein Stacktrace). Startreihenfolge: `loadConfig` -> `createSql` -> `select 1` mit Timeout -> `runMigrations` -> `listen`.

---

### `server/app.mjs` (Hono-App, request-response)

**Analog für Header-Satz:** `scripts/serve.mjs` Z. 61-66. Die API muss denselben Satz auf **allen** Antworten (auch 404/500) liefern:
```js
const HEADERS = {
  'content-security-policy': CSP,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
};
```
Nicht kopieren, sondern CSP importieren (`import { CSP } from '../tools/csp.mjs'`); eigene globale Middleware (`app.use('*', ...)`) setzt diese vier Header, `notFound`/`onError` laufen durch dieselbe Middleware oder setzen sie explizit. Codebeispiel Health-Route/`notFound`/`onError`: `08-RESEARCH.md` Z. 280-295 (Hono-Details per Context7 prüfen). `createApp({ sql, config })` nimmt `sql` als Parameter, damit Tests ein Fake-`sql` (Tagged-Template-Funktion) einsetzen.

Test-Muster für Standard-Header ohne `server`/`x-powered-by` siehe `serve.test.mjs` Z. 161-172 (auch für API übernehmen).

---

### `server/config.mjs` (utility, transform)

**Analog:** `tools/check-deps.mjs` `checkPkg` (Z. 40-51): sammelt alle Fehler in ein Array, statt beim ersten zu werfen, Meldungen auf Deutsch mit Kontext-Präfix:
```js
function checkPkg(pkg) {
  const errors = [];
  for (const k of RUNTIME_KEYS) { /* ... */ errors.push(`package.json: ${k} muss leer sein`); }
  for (const [name, ver] of Object.entries(pkg.devDependencies ?? {})) {
    if (/^[\^~]/.test(ver)) errors.push(`package.json: ${name} nicht exakt gepinnt (${ver})`);
  }
  return errors;
}
```
Übernehmen: reine Funktion `loadConfig(env = process.env)`, `errors[]` sammeln, am Ende `throw new ConfigError(errors.join('\n'))`, Rückgabe `Object.freeze(...)`. Defaults- und Validierungstabelle: RESEARCH Pattern 3 (Z. 175-188). Upload-Default 5242880 an `LIMITS.attachmentBytes` aus `src/data/schema.js` anlehnen (Wert per Test abgleichen, nicht importieren, wenn das die Importregel verletzt; Server darf aber direkt aus `../src/data/*` importieren). Geheimnisse nie in Meldungen.

---

### `server/db/migrate.mjs` (service, file-I/O + batch)

**Analog (Dateiliste/Pfade):** `tools/check-deps.mjs` Z. 1-3, 13-27:
```js
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
// walk(): readdir(dir, { withFileTypes: true }) -> path.join(dir, e.name)
```
Übernehmen: `readdir` + `path.join`, Pfad aus `import.meta.url` (nicht `cwd`), `name.endsWith('.sql')`-Filter mit strengerer `NAME_RE`. Checksumme und `NAME_RE`: Code-Beispiel `08-RESEARCH.md` Z. 273-277. Transaktion/Advisory-Lock: Pattern 2 (Z. 164). Annahme A1 (`tx.unsafe` mit mehreren Statements) per Test mit zwei Statements in einer Datei absichern.

### `server/db/migrate-cli.mjs` (CLI)

**Analog:** `tools/check-deps.mjs` Z. 77-85, exakt kopieren:
```js
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = await checkDeps();
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('check-deps: ok');
  }
}
```
(Logik als Export, CLI-Block nur als Aufrufer; Ausgabe `migrate: ...` analog.)

---

### `tools/check-deps.mjs` (Erweiterung für SRV-03)

**Ist:** `checkPkg` verlangt für Root leere Runtime-Deps; `DEV_ALLOW` (Z. 5); `checkDeps({ root, pkg, files })` (Z. 69-75) ist injizierbar und wird von Tests mit `pkg`/`files` gefüttert.

Erweiterung nach demselben Muster:
- Neue Konstante `SERVER_ALLOW = ['hono', '@hono/node-server', 'postgres']` neben `DEV_ALLOW`.
- Neue Funktion `checkServerPkg(pkg)`: genau diese drei Namen in `dependencies`, exakt gepinnt (gleiche Regex `/^[\^~]/`), die übrigen `RUNTIME_KEYS`/`devDependencies` leer; Fehlerpräfix `server/package.json: ...`.
- `checkDeps` akzeptiert zusätzlich `serverPkg` (Default: `server/package.json` lesen, wenn vorhanden) und `serverFiles`; `loadFiles` um `walk(path.join(root,'server'), '.mjs')` ergänzen (`node_modules` überspringen!). In `checkFile` neuer Zweig für `server/**/*.mjs`: erlaubt sind `./`, `../`, `node:` und die drei Pakete, alles andere Fehler `unerlaubter Import`.
- Der bestehende Zweig verwendet `IMPORT_RE` (Z. 7) wieder.
- Wichtig: `walk` muss `node_modules` ausschließen, sonst scannt `check-deps` Fremdcode.

### `test/unit/check-deps.test.mjs` (Erweiterung)

Muster Z. 1-22 (Fixtures als Objekte, `assert.equal(e.length, n)` / `assert.deepEqual(good, [])`):
```js
const okPkg = { devDependencies: { eslint: '10.17.0' } };
test('devDependency ausserhalb der Allowlist ist Fehler', async () => {
  const e = await checkDeps({ pkg: { devDependencies: { 'left-pad': '1.0.0' } }, files: {} });
  assert.equal(e.length, 1);
});
```
Neue Tests: Server-Pkg mit `^`-Pin, mit viertem Paket, mit `devDependencies` -> Fehler; Server-Datei mit `import 'lodash'` -> Fehler; gültiger Satz -> `[]`. Der Test `echtes Repo ist sauber` (Z. 45-47) deckt automatisch das echte `server/` ab und darf nicht rot werden (kein `node_modules`-Scan).

---

### Server-Tests (`server/test/*.test.mjs`)

**Primärer Analog:** `test/unit/serve.test.mjs`.

**Imports/Setup-Muster** (Z. 1-25):
```js
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { CSP } from '../../tools/csp.mjs';   // aus server/test/: '../../tools/csp.mjs'

let server; let port;
before(async () => {
  server = createAppServer();
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  port = server.address().port;
});
after(() => new Promise((ok) => server.close(ok)));

const raw = (path) => new Promise((ok, fail) => {
  request({ host: '127.0.0.1', port, path, method: 'GET' }, (res) => {
    res.resume(); res.on('end', () => ok(res));
  }).on('error', fail).end();
});
```
`serve-combined.test.mjs`: gleiches Gerüst, aber Server = `createServer` aus der in `main.mjs` exportierten Factory (Handler-Bau als exportierte Funktion `createCombinedServer({ app, root })` trennen vom Start, sonst nicht testbar) mit Fake-`sql`.

**Header-/Sperr-Assertions kopieren** (Z. 33-49):
```js
for (const p of ['/package.json', '/.planning/STATE.md', ...]) {
  test(`gesperrt: ${p}`, async () => {
    const res = await raw(p);
    assert.equal(res.statusCode, 404);
    assert.equal(res.headers['content-security-policy'], CSP);
  });
}
```
Auf `/server/main.mjs`, `/server/migrations/0001_init.sql`, `/api/gibtsnicht` (JSON-404 mit CSP), `/api/health` (200, CSP, `cache-control: no-store`) anwenden.

**tmpdir-Fixture-Muster** (Z. 80-97) für `migrate-files.test.mjs` (Verzeichnis mit Dummy-`.sql`, Lücken, Dubletten, CRLF vs LF gleiche Checksumme):
```js
const dir = mkdtempSync(join(tmpdir(), 'serve-'));
writeFileSync(join(dir, 'styleguide.html'), '...');
try { /* ... */ } finally { rmSync(dir, { recursive: true, force: true }); }
```

**Config-Test:** Stil `check-deps.test.mjs` (kleine, eigenständige `test()`-Blöcke, `assert.throws`/`assert.deepEqual`). `.env.example`-Defaults-Abgleich: Datei per `readFile` parsen, mit `loadConfig`-Defaults vergleichen.

**DB-Tests:** Kein Analog im Repo. Struktur wie oben, plus `describe(..., { skip })` mit Probe (RESEARCH Pattern 6, Z. 203-210); DB pro Datei in `before`, `drop()` in `after`.

---

### `server/package.json` (config)

**Analog:** Root `package.json` (Felder `type: module`, `private: true`, `engines`, exakte Pins ohne `^`):
```json
"type": "module",
"private": true,
"engines": { "node": ">=24" },
```
Server: `"engines": {"node": ">=24.7"}`, `"scripts": {"test": "node --test \"test/**/*.test.mjs\""}` (gleiche Glob-Schreibweise wie Root `test:unit`), `dependencies` genau `hono 5.0.5`, `@hono/node-server 2.2.0`, `postgres 4.3.0`. `.npmrc`: `save-exact=true`.

### Root `package.json` (Skripte)

Bestehender Stil: `"serve": "node scripts/serve.mjs"`, `"deps": "node tools/check-deps.mjs"`, `"test:fast": "npm run lint && npm run contrast && npm run deps && npm run test:unit"`.
Neu (Skripte aus RESEARCH Pattern 7): `server`, `server:dev`, `migrate`, `db:up`, `db:test:up`, `db:down`, `test:server`. `test:fast` wird zu `... && npm run test:unit && npm run test:server`. `npm run serve` unverändert. Root-`devDependencies`/Allowlist nicht erweitern.

### `eslint.config.js` (Erweiterung)

**Ist** (Z. 56-58):
```js
{
  files: ['scripts/**', 'tools/**', 'test/**', '*.config.js'],
  languageOptions: { globals: { ...globals.node } },
},
```
Ändern: `files: ['scripts/**', 'tools/**', 'test/**', 'server/**', '*.config.js']`. `js.configs.recommended` (Z. 26) gilt global; Sink-Regeln gelten nur für `src/**` und stören nicht. `server/node_modules` ist per Default ignoriert; zur Sicherheit `'server/node_modules/**'` in `ignores` (Z. 21-24) ergänzen. Hinweis: `test/unit/lint.test.mjs` existiert; prüfen, dass es nicht auf die Dateiliste fixiert ist.

### `.gitignore` (Erweiterung)

Ist-Inhalt (Zeilen): `node_modules/`, `test-results/`, `playwright-report/`, `blob-report/`, `.cache/`, `dist/`. Ergänzen: `.env`, `.env.*`, `!.env.example` (Trailing-Slash-Stil beibehalten, `node_modules/` gilt bereits rekursiv auch für `server/node_modules`).

### `tools/run-server-tests.mjs` (CLI-Wrapper)

**Analog:** `tools/check-deps.mjs` Z. 1-3 und 77-85 (CLI-Guard, `process.exitCode`). Logik: `existsSync('server/node_modules/hono')` (Pfad relativ zu `import.meta.url`); fehlt -> Hinweis `npm --prefix server ci`, Exit 0 (mit `REQUIRE_SERVER=1` Exit 1); sonst `spawnSync(process.execPath, ['--test', ...])` mit `stdio: 'inherit'`, Exit-Code durchreichen.

---

## Shared Patterns

### Zentrale CSP/Header-Quelle
**Quelle:** `tools/csp.mjs` Z. 3-17 (`CSP`, `CSP_META`, `DIRECTIVES`)
**Gilt für:** `server/app.mjs`, `server/main.mjs`, alle Header-Tests. Immer `import { CSP } from '../tools/csp.mjs'`, nie duplizieren. Test-Assertion: `assert.equal(res.headers['content-security-policy'], CSP)`.

### Stil für Fehlermeldungen und CLI
**Quelle:** `tools/check-deps.mjs` Z. 77-85
Fehler als Zeilenliste auf `console.error`, `process.exitCode = 1`, kein `process.exit`, Erfolg mit `name: ok`. Meldungen auf Deutsch (CLAUDE.md, Memory "Nur Deutsch"), Code-Bezeichner englisch/original.

### Entry-Guard
**Quelle:** `scripts/serve.mjs` Z. 122 bzw. `tools/check-deps.mjs` Z. 77
Module exportieren Funktionen, Start nur wenn Datei direkt aufgerufen wird; macht alles per `node:test` importierbar. Windows-sicher über `fileURLToPath`/`pathToFileURL` (nie String-Vergleich von Pfaden).

### Test-Konventionen
**Quelle:** `test/unit/*.test.mjs`
`node:test` + `node:assert/strict`, flache `test('Beschreibung', ...)`-Aufrufe (deutsche Titel), kein Mocking-Framework, Fixtures per `mkdtempSync(join(tmpdir(), ...))` mit `finally`-Cleanup, Server auf Port 0 an `127.0.0.1`, Dateiendung `.test.mjs`.

### Pfadauflösung unter Windows
Immer relativ zu `import.meta.url` (`fileURLToPath`, `new URL(...)`), `path.join`, nie `process.cwd()`; Host `127.0.0.1` statt `localhost`.

### Dateikonventionen
Root-Paket: `"type": "module"`, exakte Pins, Allowlist-Prinzip (`DEV_ALLOW`) — für `server/package.json` analog `SERVER_ALLOW` in `check-deps`.

## No Analog Found

Planer nutzt RESEARCH.md-Muster:

| Datei | Rolle | Data Flow | Grund |
|---|---|---|---|
| `server/db/pool.mjs` | provider | CRUD | Kein DB-Code im Repo; RESEARCH Pattern 2/6, `postgres(url, { max, connect_timeout, onnotice })` |
| `server/migrations/0001_init.sql` | migration | CRUD | Erste SQL-Datei; nur `meta` (A6); LF-Zeilenenden |
| `server/test/helpers/test-db.mjs` | utility | CRUD | Probe/Skip/Schutzprüfung neu (Pattern 6) |
| `docker-compose.yml` | config | – | Kein Docker im Repo (Pattern 5; A2 PG-18-Mountpfad als MORNING-CHECK) |
| `.env.example` | config | – | Neu; Platzhalter `change-me`, Defaults identisch zum Code |
| `.gitattributes` | config | – | Neu; `*.sql`, `*.sh`, `*.yml`, `.env.example` mit `eol=lf` |
| `server/test/migrate.db.test.mjs`, `test-db.test.mjs` | test | CRUD | Kein DB-Testbeispiel; nur Gerüst von `serve.test.mjs` |

## Metadata

**Analog-Suchbereich:** `scripts/`, `tools/`, `test/unit/`, Root-Konfigdateien (`package.json`, `eslint.config.js`, `.gitignore`)
**Gescannte Dateien:** ca. 95 per Glob, 6 vollständig gelesen (`serve.mjs`, `check-deps.mjs`, `csp.mjs`, `serve.test.mjs`, `check-deps.test.mjs`, `eslint.config.js`/`package.json`)
**Kein `server/`, kein Docker, keine SQL-Dateien im Repo vorhanden** (Greenfield-Anteil).
**Extraktionsdatum:** 2026-12-24
