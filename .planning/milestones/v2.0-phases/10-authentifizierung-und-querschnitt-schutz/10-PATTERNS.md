# Phase 10: Authentifizierung und Querschnitt-Schutz - Pattern Map

**Mapped:** 2026-12-25
**Files analyzed:** 31 (neu/geändert)
**Analogs found:** 25 / 31 (6 ohne Analog, siehe unten)

## File Classification

| Neue/geänderte Datei | Role | Data Flow | Nächster Analog | Match |
|---|---|---|---|---|
| `server/migrations/0005_auth.sql` | migration | CRUD | `server/migrations/0004_blob_size.sql` (+ 0001/0002 für Tabellenstil) | role-match |
| `server/app.mjs` (ändern: Middleware-Kette, Fehlerformat, Auth-Routen mounten) | config/route | request-response | sich selbst (`server/app.mjs`) | exact |
| `server/main.mjs` (ändern: Purge-Timer, shutdown) | config | event-driven | sich selbst (`start()`/`shutdown`) | exact |
| `server/auth/password.mjs` | service | transform | `src/app/auth/password.js` + `local-gateway.js` (Dummy-Hash) | role-match |
| `server/auth/sessions.mjs` | service | CRUD | `server/db/pg-engine.mjs` (SQL-Stil, `sql.begin`) | role-match |
| `server/auth/cookie.mjs` | utility | request-response | kein Analog | none |
| `server/auth/email.mjs` | utility | transform | `normEmail` in `local-gateway.js:17` | exact |
| `server/middleware/csrf.mjs` | middleware | request-response | `withHeaders`-Middleware in `server/app.mjs:28` | partial |
| `server/middleware/rate-limit.mjs` | middleware | request-response | kein Analog | none |
| `server/middleware/session.mjs` (+ default-deny) | middleware | request-response | `server/app.mjs:28` | partial |
| `server/middleware/errors.mjs` | middleware | request-response | `notFound`/`onError` in `server/app.mjs:43-45` | exact |
| `server/routes/auth.mjs` | route | request-response | `/api/health` in `server/app.mjs:34` | partial |
| `server/test/auth/*.test.mjs` (unit) | test | request-response | `server/test/app.test.mjs` | exact |
| `server/test/auth/*.db.test.mjs` | test | CRUD | `server/test/pg-engine.db.test.mjs` | exact |
| `server/test/helpers/auth.mjs` | test-helper | CRUD | `server/test/helpers/test-db.mjs`, `pg-repo.mjs` | exact |
| `server/test/app.test.mjs` (ändern: Fehlerformat) | test | request-response | sich selbst | exact |
| `src/app/auth/gateway.js` (ändern: `AUTH_CODES`) | model | n/a | sich selbst | exact |
| `src/app/auth/http-gateway.js` | service | request-response | `src/app/auth/local-gateway.js` | role-match |
| `src/app/auth/server-mode.js` | utility | request-response | kein Analog | none |
| `src/app/auth/strength.js` + `common-passwords.js` | utility | transform | `src/app/auth/password.js` (DOM-frei) | role-match |
| `src/app/boot-page.js` (ändern: Gateway-Fassade) | provider | request-response | sich selbst (`createAuthGateway`, Zeile 150) | exact |
| `src/pages/login.js`, `signup.js` (ändern) | component | request-response | `src/pages/login.js` | exact |
| `src/pages/settings.js` (ändern: Passwort-Abschnitt) | component | request-response | sich selbst; Formular wie `login.js` | role-match |
| `login.html`, `signup.html`, `settings.html` | component | n/a | sich selbst | exact |
| `src/i18n/de.js`, `en.js` | config | n/a | sich selbst (Paritätstest) | exact |
| `test/unit/strength.test.mjs`, `http-gateway.test.mjs` | test | transform | `test/unit/auth-gateway.test.mjs` | exact |
| `playwright.server.config.js` | config | n/a | `playwright.config.js` (webServer, Zeile 20) | role-match |
| `tools/e2e-server.mjs` | config | event-driven | `server/main.mjs` `start()` + `createTestDb` | role-match |
| `test/e2e-server/*.spec.js` | test | request-response | `test/e2e/auth.spec.js` | role-match |

## Pattern Assignments

### `server/app.mjs` + `server/middleware/errors.mjs` (Fehlerformat, Header)

**Bestehend** (`server/app.mjs:23-45`): `withHeaders` setzt `HEADERS` aus `scripts/serve.mjs` auf JEDE Antwort, auch notFound/onError.
```js
app.use('*', async (c, next) => { await next(); withHeaders(c.res); });
app.notFound((c) => withHeaders(c.json({ error: 'not_found' }, 404)));
// Nie err.message ausgeben oder loggen (DSGVO, keine Interna nach außen)
app.onError((_err, c) => withHeaders(c.json({ error: 'internal' }, 500)));
```
**Ändern auf** `{ error: { code: 'NOT_FOUND' | 'INTERNAL' | 'DB_UNAVAILABLE' } }` und `server/test/app.test.mjs:41,56` (deepEqual `{ error: 'db_unavailable' }`, `'not_found'`) im selben Plan anpassen. `void config;` (Zeile 21) entfernen, `config` jetzt benutzen.
**Reihenfolge** (RESEARCH): headers -> errors -> csrf -> content-type/bodyLimit -> rate-limit -> session -> default-deny -> Routen. `app.use('/api/*', ...)` VOR den Routen. Unbekannte `/api/*`-Pfade ohne Cookie: 401, nicht 404.
`createApp({ sql, config, healthTimeoutMs, ...injizierbar: now, getIp })` beibehalten (Tests via `app.request`).

### `server/main.mjs` (Purge-Timer)

**Analog** `start()` Zeilen 40-66: `shutdown` schließt Server und Pool. Purge beim Start nach `runMigrations`, dann `setInterval(...).unref()`; Timer in `shutdown` mit `clearInterval` aufräumen.
```js
const shutdown = () => { server.close(); sql.end({ timeout: 5 }).catch(() => {}); };
```

### `server/migrations/0005_auth.sql` (migration)

**Analog** `0004_blob_size.sql`: Kommentarkopf mit Begründung, reines DDL, nummeriert, 0001-0004 unverändert (Checksummensperre). Tabellen `users`/`sessions` laut RESEARCH "Datenmodell". Constraint-Namen explizit vergeben (z. B. `users_email_norm_key`), damit `23505` über `constraint_name` unterscheidbar ist. `contact_id` nullable ohne FK (vorher `0002` auf `contacts` prüfen).

### `server/auth/password.mjs` (service, transform)

**Analog Frontend:** `src/app/auth/password.js` (`PW_MIN`, `PW_MAX`, `isValidPassword`, `pwLen`; per relativem Import nutzbar, nur `node:`/relativ erlaubt wegen `tools/check-deps.mjs`) und Dummy-Hash-Muster `local-gateway.js:104-108`:
```js
if (!rec) {
  // einheitliche Dauer: Dummy-Ableitung
  if (typeof password === 'string' && pwLen(password) <= PW_MAX) await hashPassword(password, DUMMY_SALT, this.iterations);
  throw new AuthError(AUTH_CODES.INVALID_CREDENTIALS);
}
```
Server: Argon2id-PHC-String (RESEARCH Pattern 1), Dummy beim Start mit echten Parametern ableiten, Semaphore (max. 2) mit Queue-Grenze -> 503 `BUSY`, `normalize('NFKC')`, `timingSafeEqual`. Fallback scrypt mit `maxmem` 256 MiB.

### `server/auth/email.mjs`

Direkt übernehmen (`local-gateway.js:17`): `const normEmail = (email) => String(email).trim().normalize('NFC').toLowerCase();`

### `server/auth/sessions.mjs` (service, CRUD)

**Analog** `server/db/pg-engine.mjs` (tagged-template `sql`, `sql.begin`) und Fehlerbehandlung `server/db/pg-errors.mjs` (Code-Sets, `23505` in `CONFLICT`; nie `cause` an Clients). Für `EMAIL_TAKEN` `err.code === '23505'` plus `constraint_name` prüfen, `pg-errors.mjs` zuerst lesen. Passwortwechsel in einer `sql.begin`-Transaktion (RESEARCH Pitfall 3).

### `server/middleware/csrf.mjs`, `session.mjs`, `rate-limit.mjs`

Kein direkter Analog; Form ist das Hono-Middleware-Muster aus `app.mjs:28` (`async (c, next) => {...; await next(); }`). Code aus RESEARCH Pattern 4 (CSRF) übernehmen: `Sec-Fetch-Site` entscheidet allein, sonst `Origin` gegen `Host`; 403 `CSRF`, 415, 413 über `hono/body-limit` mit `onError`. Rate-Limit: Map mit Obergrenze (10 000), injizierbare Uhr, `getConnInfo(c)` in try/catch.

### `server/routes/auth.mjs`

Analog `/api/health` (`app.mjs:34-41`): try/catch, `c.json(...)`, nie Fehlertext ausgeben. Als `registerAuthRoutes(app, deps)` oder `new Hono()` + `app.route('/api/auth', ...)`. Allowlist exakt nach `method + c.req.path`.

### Server-Tests

**Unit-Analog** `server/test/app.test.mjs`:
```js
const config = loadConfig({ DATABASE_URL: 'postgres://u:p@127.0.0.1:1/x', REGISTRATION: 'open' });
const res = await createApp({ sql: okSql, config }).request('/api/health');
assert.deepEqual(await res.json(), { status: 'ok' });
```
`assertHeaders(res)` für jede neue Antwort wiederverwenden. Unsichere Requests brauchen Header `Sec-Fetch-Site: same-origin`.

**DB-Analog** `server/test/pg-engine.db.test.mjs:30-45`:
```js
describe('...', { skip: await dbSkipReason() }, () => {
  before(async () => { db = await createTestDb(); sql = db.sql; });
  after(async () => { await db?.drop(); });
  beforeEach(async () => { /* truncate users/sessions */ });
```
Dateiname `*.db.test.mjs`; `createTestDb()` liefert `{ sql, url, name, drop }` mit Migrationen. Hilfsfunktionen in `server/test/helpers/auth.mjs` nach dem Stil von `pg-repo.mjs` (`resetDb`).

### `src/app/auth/http-gateway.js` (service, request-response)

**Analog** `local-gateway.js`: Klasse mit privatem `#guard`, wirft `AuthError(AUTH_CODES.X)`, `toAccount(r)`. Interface `AuthGateway` aus `gateway.js:15-24` (signUp, logIn, logInGuest, logOut, currentAccount, renameCurrent) plus `changePassword`. Fehlerabbildung wie RESEARCH "Code Examples (Frontend-Gateway)"; `AUTH_CODES` in `gateway.js` um `RATE_LIMITED`, `REGISTRATION_CODE_INVALID`, `REGISTRATION_CLOSED` erweitern (`Object.freeze`).
Test-Analog `test/unit/auth-gateway.test.mjs`: `fakeStore()`, Gateway per Konstruktor-Injektion; für HTTP `fetch` injizierbar machen (Parameter `fetchImpl = fetch`).

### `src/app/boot-page.js` (Fassade)

Einzige Integrationsstelle: Zeile 88 `import { createAuthGateway } from './auth/local-gateway.js';` und Zeile 150 `gateway = await createAuthGateway();`. Ersetzen durch Fassade (RESEARCH Open Question 1): Servermodus -> `ServerAuthGateway`, Gast und statisch -> lokal. Beim Server-Login `writeSession({accountId: user.id})` (aus `session.js`) und lokales Seeden (Spalten + Self-Kontakt) aus `local-gateway.js` extrahieren. `guard: 'public'` (Zeile 141) bekommt kein Gateway; Servermodus-Probe nur für login/signup/settings.

### `src/pages/login.js`, `signup.js`, `settings.js`

**Analog** `login.js`: `bootPage({ guard, onReady({ gateway }) })`, `validate/showErrors/showSummaryOnly/clearErrors` aus `ui/form-errors.js`, `busy()`, `announce(t('auth.checking'))`, `rerender` bei `localechange`. Fehlerabbildung Zeile 57-58 um neue Codes erweitern:
```js
const key = code === 'INVALID_CREDENTIALS' ? 'error.login' : code === 'STORAGE' ? 'error.storage' : 'error.generic';
```
Settings: `init({ account, gateway })` (Zeile 15) erweitern; Passwort-Abschnitt nur bei Servermodus einblenden, Formular nach dem `login.js`-Muster. Keine `innerHTML` mit Servertexten (`textContent`). `password-toggle.js` (`initPasswordToggles(form)`) wiederverwenden.

### `src/app/auth/strength.js`

DOM-frei wie `password.js` (`// @ts-check`, reine Exporte, Nutzung von `pwLen`). Unit-Test unter `test/unit/` nach dem Muster der `auth-password.test.mjs`. Ausgabe über `announce()` aus `ui/announcer.js`.

### i18n

`src/i18n/de.js` und `en.js` mit identischen Schlüsselmengen (bestehender Test `test/unit/i18n.test.mjs`). Neue Schlüssel laut RESEARCH Zeile 285 und UI-SPEC "Copywriting Contract".

### `playwright.server.config.js` / `tools/e2e-server.mjs`

**Analog** `playwright.config.js:20-26`:
```js
webServer: { command: 'node scripts/serve.mjs', url: 'http://127.0.0.1:4173/', reuseExistingServer: false, env: { PORT: '4173' }, timeout: 15000 },
```
Neue Config: `testDir: 'test/e2e-server'`, Port 4174, `workers: 1`. `tools/e2e-server.mjs`: `createTestDb()` (`server/test/helpers/test-db.mjs`) + `createApp` + `createCombinedServer` wie `main.mjs:48-55`; `COOKIE_SECURE=false`, Rate-Limit-Limits hochsetzen. E2E-Spec-Stil von `test/e2e/auth.spec.js` (Locators `getByLabel`, `form[data-ready]`).

## Shared Patterns

### Keine Interna nach außen
**Quelle:** `server/app.mjs:44-45`, `server/db/pg-errors.mjs:2`. Alle Handler: nur `{ error: { code } }`, nie `err.message`, SQL, Stack, IP.
**Gilt für:** alle Server-Dateien.

### Sicherheitsheader auf jeder Antwort
**Quelle:** `server/app.mjs:23-31` (`withHeaders`). Auch auf 401/403/415/429 prüfen (`assertHeaders` in `app.test.mjs`).

### Injektion statt Globals
**Quelle:** `createApp({ sql, config, healthTimeoutMs })` und `LocalAuthGateway`-Konstruktor. Uhr, `getIp`, `hashFn`, `fetchImpl` injizierbar, damit Tests ohne Netzwerk, Zeitmessung oder Docker laufen.

### Import-Allowlist
**Quelle:** `tools/check-deps.mjs`. Server und `tools/`: nur `hono`, `@hono/node-server`, `postgres`, `node:*`, relative Imports. Keine neuen Pakete.

### Frontend-Konventionen
`// @ts-check` + JSDoc, ES-Module, `t()`/`announce()` für alle Texte, Formfehler über `ui/form-errors.js`, Fokus/ARIA wie bestehende Formulare.

## No Analog Found

| Datei | Role | Data Flow | Grund |
|---|---|---|---|
| `server/auth/cookie.mjs` | utility | request-response | Erste Cookie-Nutzung; `hono/cookie` mit `prefix: 'host'` (RESEARCH Pattern 3) |
| `server/middleware/rate-limit.mjs` | middleware | request-response | Kein Limiter vorhanden; RESEARCH Rate-Limit-Abschnitt |
| `src/app/auth/server-mode.js` | utility | request-response | Erste Servermodus-Erkennung; RESEARCH Pattern 5 |
| `server/test/auth/default-deny.test.mjs` (Routen-Iteration über `app.routes`) | test | request-response | Neuartig; RESEARCH Pitfall 7 |
| `server/test/auth/csrf.test.mjs` (Matrix) | test | request-response | Neuartig |
| `common-passwords.js` (Liste) | data | n/a | Neu zu erstellen, selbst gehostet, wenige hundert Einträge |

## Metadata

**Analog-Suchbereich:** `server/`, `server/test/`, `src/app/`, `src/app/auth/`, `src/pages/`, `test/unit/`, `test/e2e/`, `playwright.config.js`, `tools/`
**Gescannte Dateien:** ca. 25
**Extraktionsdatum:** 2026-12-25
