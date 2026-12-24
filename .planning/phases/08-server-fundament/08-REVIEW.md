---
phase: 08-server-fundament
reviewed: 2026-12-24T00:00:00Z
depth: standard
files_reviewed: 27
files_reviewed_list:
  - .env.example
  - .gitattributes
  - .gitignore
  - docker-compose.yml
  - eslint.config.js
  - package.json
  - scripts/serve.mjs
  - server/.npmrc
  - server/app.mjs
  - server/config.mjs
  - server/db/migrate-cli.mjs
  - server/db/migrate.mjs
  - server/db/pool.mjs
  - server/main.mjs
  - server/migrations/0001_init.sql
  - server/package.json
  - server/test/app.test.mjs
  - server/test/compose.test.mjs
  - server/test/config.test.mjs
  - server/test/helpers/test-db.mjs
  - server/test/migrate-files.test.mjs
  - server/test/migrate.db.test.mjs
  - server/test/serve-combined.test.mjs
  - server/test/test-db.test.mjs
  - test/unit/check-deps.test.mjs
  - tools/check-deps.mjs
  - tools/run-server-tests.mjs
findings:
  critical: 0
  warning: 7
  info: 8
  total: 15
status: issues_found
---

# Phase 08: Code Review Report

**Reviewed:** 2026-12-24
**Depth:** standard
**Files Reviewed:** 27
**Status:** issues_found

## Summary

Geprüft wurden das Server-Fundament (Hono-App, kombinierter Same-Origin-Server, Konfiguration, Pool, Migrationsrunner und CLI), die Compose-Datei, der Dependency-Gate (`tools/check-deps.mjs`), der Test-Runner und die zugehörigen Tests.

Die sicherheitskritischen Grundlagen halten: Konfigurationsfehler geben keine Geheimnisse preis, das Routing zwischen `/api` und Statik lässt sich nicht über Kodierungstricks umgehen (`/api%2F…`, `/public/../api/…` und Absolute-Form-Targets landen alle im 404 der Statik), Ports werden nur an Loopback gebunden, und die Migrationen laufen transaktional unter Advisory-Lock. Einen Blocker habe ich nicht gefunden.

Die Schwächen liegen in der Fehlerbehandlung an den Rändern. Bei einem Migrations- oder Listen-Fehler bleibt der Pool offen, und die Meldung sagt nichts. Der Health-Check hat kein Zeitlimit. Der erste Migrationsschritt hüllt DB-Fehler nicht ein. Der Dependency-Gate prüft `.js`-Dateien im Server nicht. Der Test-DB-Schutz lässt sich mit `localhost` gegenüber `127.0.0.1` umgehen. Dazu kommt, dass die Test-Gates still grün werden, wenn Postgres oder `server/node_modules` fehlen.

## Warnings

### WR-01: Pool bleibt bei Migrations- oder Listen-Fehler offen, Meldung ist nichtssagend

**File:** `server/main.mjs:44-51`, `server/main.mjs:69-71`
**Issue:** `sql.end()` wird nur im Catch-Zweig der Erreichbarkeitsprobe aufgerufen. Wirft danach `runMigrations(sql)` (Zeile 44) oder `server.listen` (Zeile 48 bis 51, z. B. `EADDRINUSE`), bleibt der postgres.js-Pool mit einer offenen Socket-Verbindung bestehen. Der Prozess beendet sich erst nach `idle_timeout` (30 s, `server/db/pool.mjs:7`), obwohl `reportError` schon `exitCode = 1` gesetzt hat. Bei `EADDRINUSE` gibt `reportError` außerdem nur `Start fehlgeschlagen (unerwarteter Fehler). Error` aus, ohne Port und ohne Ursache (`err.code`). Damit lässt sich der häufigste Startfehler nicht diagnostizieren.
**Fix:**
```js
const sql = createSql(config);
try {
  // Probe …
  const { applied } = await runMigrations(sql);
  // …
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(config.port, config.host, ok); });
} catch (err) {
  await sql.end({ timeout: 1 }).catch(() => {});
  if (err?.code === 'EADDRINUSE') throw new StartError(`Port ${config.port} auf ${config.host} ist belegt (PORT in .env ändern).`);
  throw err;
}
```
In `reportError` zusätzlich `err.code` ausgeben, wenn vorhanden (das ist kein Geheimnis).

### WR-02: DB-Probe meldet jeden Fehler als "nicht erreichbar"

**File:** `server/main.mjs:38-40`
**Issue:** Der Catch fängt alle Fehler der Probe ab, auch falsches Passwort (`28P01`), eine fehlende Datenbank (`3D000`) und fehlende SSL-Unterstützung. Gemeldet wird immer "nicht erreichbar. Läuft npm run db:up?". Bei einem Auth-Fehler schickt das den Betreiber in die falsche Richtung.
**Fix:** `err.code` auswerten und dafür eigene, geheimnisfreie Meldungen ausgeben, z. B. `28P01` als "Anmeldung abgelehnt (Benutzer/Passwort in DATABASE_URL prüfen)" und `3D000` als "Datenbank existiert nicht". Nur `ECONNREFUSED`, `ETIMEDOUT` und `timeout` sollen als "nicht erreichbar" gelten.

### WR-03: Erster Migrationsschritt hüllt DB-Fehler nicht in `MigrationError`

**File:** `server/db/migrate.mjs:75-85`
**Issue:** Nur die Schleife über die Dateien (Zeile 90 bis 106) wandelt Fehler in `MigrationError` um. Der Prüf-Block davor (Advisory-Lock, `create table if not exists schema_migrations`, Drift-Abgleich) läuft ohne `try/catch`. Ein `ECONNREFUSED` in `npm run migrate` (dort gibt es keine vorgeschaltete Probe) oder ein `permission denied for schema public` kommt als roher postgres.js-Fehler an. `reportError` gibt dann nur `Start fehlgeschlagen (unerwarteter Fehler). PostgresError` aus. Die Ursache geht verloren, und für die CLI ist die Meldung auch inhaltlich falsch ("Start").
**Fix:**
```js
try {
  await sql.begin(async (tx) => { /* … */ });
} catch (err) {
  if (err instanceof MigrationError) throw err;
  throw new MigrationError(`Migrationsstatus konnte nicht gelesen werden: ${err.message}`, { cause: err });
}
```
In `migrate-cli.mjs` eine eigene Fehlerausgabe ("migrate fehlgeschlagen") statt `reportError` aus `main.mjs` verwenden.

### WR-04: `/api/health` hat kein Zeitlimit

**File:** `server/app.mjs:22-29`
**Issue:** `await sql\`select 1\`` hat kein Timeout. Wenn der Pool ausgeschöpft ist (`DB_POOL_MAX`) oder eine bestehende Verbindung nach einer Netzwerkpartition hängt, bleibt der Request bis zum Node-`requestTimeout` (300 s) offen. Ein Health-Endpoint, der hängt, statt 503 zu liefern, nützt Monitoring und Orchestrierung nichts. Außerdem bindet jeder hängende Health-Request eine Socket-Verbindung.
**Fix:**
```js
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms).unref())]);
app.get('/api/health', async (c) => {
  try { await withTimeout(sql`select 1`, 2000); return c.json({ status: 'ok' }); }
  catch { return c.json({ error: 'db_unavailable' }, 503); }
});
```

### WR-05: Dependency-Gate prüft nur `server/**/*.mjs`, nicht `.js` oder `.cjs`

**File:** `tools/check-deps.mjs:36`, `tools/check-deps.mjs:82`
**Issue:** `loadFiles` sammelt im Server nur `.mjs`, und `checkFile` prüft nur `server/…*.mjs`. Weil `server/package.json` `"type": "module"` setzt, sind `.js`-Dateien dort vollwertige ES-Module. Eine `server/routes/x.js` mit `import x from 'lodash'` würde die Server-Allowlist unbemerkt umgehen. Das gilt auch für transitive Laufzeit-Module außerhalb von `server/`, die der Server importiert (`scripts/serve.mjs`, `tools/csp.mjs`). Deren Imports prüft niemand.
**Fix:** `walk` für `server` auf `['.mjs', '.js', '.cjs']` erweitern und die Bedingung in `checkFile` auf `/\.(m|c)?js$/` umstellen. Optional die vom Server importierten Dateien aus `scripts/` und `tools/` mit derselben Regel prüfen.

### WR-06: Test-DB-Schutz per String-Vergleich von Host und Port leicht umgehbar

**File:** `server/test/helpers/test-db.mjs:36-56`
**Issue:** `assertSafeTestTarget` vergleicht `hostname:port` als String. `DATABASE_URL=postgres://…@localhost:55432/join` und `TEST_DATABASE_URL=postgres://…@127.0.0.1:55432/postgres` zeigen auf denselben Dev-Server, werden aber als verschieden gewertet (dasselbe gilt für `::1`). Zudem lädt `test:server` keine `.env`. `env.DATABASE_URL` ist im Testlauf also meist leer, und der Abgleich läuft ins Leere. Der Schutz greift damit fast nie, obwohl er als Sicherheitsnetz dokumentiert ist.
**Fix:** Loopback-Aliase vor dem Vergleich normalisieren (`localhost`, `127.0.0.1`, `::1` und `[::1]` auf einen Wert abbilden). Zusätzlich auf den Port prüfen: Der Dev-Port 55432 darf nicht das Testziel sein.
```js
const norm = (h) => (LOOPBACK.has(h) ? 'loopback' : h);
const hostPort = (url) => { const u = new URL(url); return `${norm(u.hostname)}:${u.port || '5432'}`; };
```

### WR-07: Test-Gates werden still grün ohne Postgres bzw. ohne `server/node_modules`

**File:** `tools/run-server-tests.mjs:23-26`, `server/test/helpers/test-db.mjs:28-34`
**Issue:** `npm run test:fast` und `npm test` beenden sich mit Exit 0, wenn `server/node_modules` fehlt (alle Server-Tests übersprungen) oder Postgres nicht läuft (alle DB-Tests übersprungen). Erzwingen lässt sich der volle Lauf nur über die Opt-in-Variablen `REQUIRE_SERVER=1` bzw. `REQUIRE_DB=1`, die nirgends in den `package.json`-Skripten gesetzt sind. Ein grüner Lauf sagt deshalb nichts über Migrationsrunner und Test-DB aus.
**Fix:** Ein Skript `test:server:full` (bzw. einen CI-Schritt) mit `REQUIRE_SERVER=1 REQUIRE_DB=1` ergänzen und in der Abnahme verbindlich verwenden. Zusätzlich die Zahl der Skips am Ende deutlich ausgeben.

## Info

### IN-01: Fehler im Node-Adapter umgehen Header und "nie loggen"-Regel

**File:** `server/main.mjs:23-25`
**Issue:** `getRequestListener` antwortet auf ungültige Host-Header oder Request-Targets selbst mit einem nackten 400 und bei Fehlern beim Streamen der Antwort mit 500 (`@hono/node-server`, `handleRequestError` und `handleResponseError`). Diese Antworten tragen weder CSP noch `nosniff` noch `no-store`, und `handleResponseError` ruft `console.error(e)` mit vollem Stack auf. Das widerspricht dem Kommentar in `app.mjs:32`.
**Fix:** `getRequestListener(app.fetch, { errorHandler: () => new Response(JSON.stringify({ error: 'bad_request' }), { status: 400, headers: { ...HEADERS, 'content-type': 'application/json' } }) })` setzen.

### IN-02: `onError` verschluckt Fehler vollständig

**File:** `server/app.mjs:33`
**Issue:** Ein 500 hinterlässt keine Spur im Log. Den Fehlertext nicht zu loggen ist datenschutzseitig richtig, aber gar nichts zu loggen macht Betriebsfehler unsichtbar.
**Fix:** Wenigstens `console.error('api 500', c.req.method, c.req.routePath, err?.name, err?.code)` ausgeben, ohne `message` und ohne Stack.

### IN-03: Globale Header überschreiben `cache-control` jeder API-Antwort

**File:** `server/app.mjs:12-20`
**Issue:** Die Middleware setzt `HEADERS` nach jedem Handler hart, also auch `cache-control: no-store`. Künftige Routen können kein eigenes Caching setzen (z. B. für Anhänge mit ETag in Phase 9/10), ohne dass es still überschrieben wird.
**Fix:** Nur setzen, wenn der Header fehlt: `if (!res.headers.has(k)) res.headers.set(k, v)`. Für CSP und `nosniff` das harte Setzen beibehalten.

### IN-04: `.env.example` als Vorlage setzt `REGISTRATION=open`

**File:** `.env.example:21`
**Issue:** Wer die Vorlage für die Produktion kopiert, bekommt offene Registrierung. Der sichere Default im Code (`code`) wird dadurch ausgehebelt. Der Kommentar warnt zwar, aber die Vorlage ist der Weg mit dem geringsten Widerstand.
**Fix:** In der Vorlage `REGISTRATION=code` setzen und im Kommentar `open` für die Entwicklung nennen. Alternativ beim Start warnen, wenn `REGISTRATION=open` und `HOST` nicht Loopback ist.

### IN-05: `migrate-cli` koppelt an die volle App-Konfiguration und an `main.mjs`

**File:** `server/db/migrate-cli.mjs:4-10`
**Issue:** Für `npm run migrate` muss die gesamte Konfiguration gültig sein, einschließlich `REGISTRATION_CODE` bei `REGISTRATION=code`, obwohl nur `DATABASE_URL` gebraucht wird. Durch den Import von `reportError` aus `main.mjs` lädt die CLI außerdem `@hono/node-server` und `scripts/serve.mjs` mit.
**Fix:** `reportError` in ein eigenes Modul (`server/errors.mjs`) auslagern. Für die CLI eine schmale Prüfung nur von `DATABASE_URL` und `DB_POOL_MAX` vorsehen.

### IN-06: Redundante Prüfung in `createTestDb`; Admin-Verbindung leckt bei Fehlern

**File:** `server/test/helpers/test-db.mjs:61-75`
**Issue:** Zeile 64 prüft `_test$` erneut, obwohl `NAME_RE` in `assertSafeTestTarget` das schon garantiert (toter Code). Schlägt `create database` fehl (Zeile 65), wird `admin` nie beendet, und der Testprozess kann bis zum Idle-Timeout hängen. Wirft `sql.end` in `drop()`, wird `admin.end()` ebenfalls übersprungen.
**Fix:** `create database` in `try { … } catch (e) { await admin.end(); throw e; }` einbetten. In `drop()` beide `end()`-Aufrufe über `finally` absichern. Zeile 64 entfernen.

### IN-07: Compose-Test erkennt ungequotete Nicht-Loopback-Ports nicht

**File:** `server/test/compose.test.mjs:8-12`
**Issue:** `bare` erfasst nur `- 5432:5432`, `lines` nur gequotete Einträge. Ein ungequotetes `- 0.0.0.0:55432:5432` passt auf keinen der beiden Filter, und der Test bleibt grün. Die Long-Syntax (`published:`/`host_ip:`) wird ebenfalls nicht geprüft.
**Fix:** Alle Zeilen unter `ports:` erfassen (`/^\s*-\s*"?([^"\s]+)"?\s*$/`) und für jede verlangen, dass sie mit `127.0.0.1:` beginnt.

### IN-08: Sicherheitsregeln aus ESLint gelten nicht für Server-Code

**File:** `eslint.config.js:30-52`, `eslint.config.js:58-61`
**Issue:** `eqeqeq`, `no-var`, `no-eval`, `no-implied-eval` und `no-new-func` gelten nur für `src/**`. Für `server/**`, `scripts/**` und `tools/**` gibt es nur die Recommended-Regeln. Gerade im Backend (später mit Nutzereingaben) wären `no-eval`, `no-new-func` und `eqeqeq` wichtig.
**Fix:** Diese Regeln in den Block für `files: ['scripts/**', 'tools/**', 'test/**', 'server/**', …]` übernehmen.

---

_Reviewed: 2026-12-24_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
