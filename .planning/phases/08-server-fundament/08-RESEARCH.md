# Phase 8: Server-Fundament - Research

**Researched:** 2026-12-24
**Domain:** Node-Backend-Gerüst (Hono + postgres.js), Docker-Postgres, SQL-Migrationsrunner, Env-Konfiguration, Test-DB-Isolation, same-origin-Auslieferung
**Confidence:** MEDIUM-HIGH (Ist-Code und Versionen HIGH; Docker-Details MEDIUM, weil der Docker-Daemon in dieser Umgebung nicht läuft und nichts gegen eine echte Postgres geprüft werden konnte)

## User Constraints

Keine CONTEXT.md vorhanden (Nutzer hat `discuss-phase` übersprungen). Maßgeblich sind die Projekt-Constraints aus `CLAUDE.md`, die Requirements SRV-01/02/03/05/06 und die Auflösungen in `.planning/research/SUMMARY.md` (dort als entschieden markiert):

- Eigenes `server/package.json` plus eigenes Lockfile, **kein npm-Workspace**; Laufzeit-Deps exakt `hono`, `@hono/node-server`, `postgres`, exakt gepinnt
- Kombinierter `server/main.mjs`, der `createStaticHandler()` aus `scripts/serve.mjs` wiederverwendet; `npm run serve` bleibt abhängigkeitsfrei
- Server importiert direkt aus `../src/data/*`, kein `shared/`-Umzug
- Nutzerwahl 2026-12-24: Registrierungsmodus `open|code|closed` per Konfiguration

### Claude's Discretion
Alles Übrige (Ports, Dateinamen, Test-DB-Strategie, Default-Werte) ist hier als Empfehlung ausgearbeitet.

### Deferred Ideas (OUT OF SCOPE)
PgEngine, Entitäten-Schema, Auth, Sessions, CSRF, REST-Routen, Anhänge (Phasen 9 bis 14). Hosting/Deployment (API-04).

<phase_requirements>
## Phase Requirements

| ID | Beschreibung | Research-Unterstützung |
|----|--------------|------------------------|
| SRV-01 | `docker compose up` für Postgres, npm-Skript für Server, same-origin, CSP unverändert | Compose-Muster, `createStaticHandler`-Refactor, `getRequestListener`, Port-Plan, CSP-Wiederverwendung |
| SRV-02 | Nummerierte SQL-Migrationen, idempotent, transaktional, Checksumme | Runner-Design (Advisory-Lock, Tx pro Datei, SHA-256 mit LF-Normalisierung) |
| SRV-03 | Nur drei Laufzeit-Deps in `server/package.json`, `check-deps` grün | `check-deps`-Erweiterung, Versionen, Slopcheck |
| SRV-05 | Isolierte `_test`-DB ohne Restzustand, `npm test` ohne Docker | DB-pro-Testdatei-Muster, Probe + Skip, Schutzprüfung |
| SRV-06 | Env-Konfiguration mit dokumentierten Defaults, Pflichtwerte brechen Start ab, keine Geheimnisse im Repo | `loadConfig()`, `.env.example`, `--env-file-if-exists` |
</phase_requirements>

## Summary

Das Repo hat bereits alle Bausteine, die Phase 8 wiederverwendet: `scripts/serve.mjs` (Allowlist, Header, CSP aus `tools/csp.mjs`, exportiert `createAppServer`, ist per `node:test` getestet in `test/unit/serve.test.mjs`), `tools/check-deps.mjs` (prüft Root-`package.json` hart auf leere Laufzeit-Deps, `DEV_ALLOW`-Liste, exakte Pins; scannt `src/**/*.js`, `styles/**/*.css`, Root-HTML), Playwright mit `webServer: node scripts/serve.mjs` auf Port 4173 (`reuseExistingServer: false`) und `eslint.config.js` mit Node-Globals für `scripts/**`, `tools/**`, `test/**`. Neu zu bauen sind `server/` (App, Config, Migrationsrunner, Test-Helfer), `docker-compose.yml`, `.env.example`, `.gitattributes` und die Anpassungen an `serve.mjs`, `check-deps`, `eslint.config.js`, `package.json` (Root-Skripte).

Kernentscheidungen: (1) `serve.mjs` wird so refaktoriert, dass die Request-Logik als `createStaticHandler({root})` exportiert wird (Node `(req,res)`-Handler) und `createAppServer` sie nur noch umschließt. `server/main.mjs` baut einen `http.Server`, der `/api/*` an `getRequestListener(app.fetch)` aus `@hono/node-server` 2.x gibt und alles andere an den statischen Handler. Das ist eine Origin, die CSP kommt weiter aus `tools/csp.mjs`, es gibt kein CORS. (2) Der Migrationsrunner nimmt pro Migrationsdatei eine Transaktion, die zuerst `pg_advisory_xact_lock` greift; die Checksumme (SHA-256 über LF-normalisierten Text) aller bereits angewandten Dateien wird vorab geprüft. (3) Test-Isolation: jede DB-Testdatei legt per Admin-Verbindung eine frische Datenbank `join_<zufall>_test` auf einem eigenen Test-Postgres-Container an, migriert, räumt per `DROP DATABASE ... WITH (FORCE)` auf. DB-Tests prüfen per Probe die Erreichbarkeit und `skip`en mit klarer Meldung (CI kann mit `REQUIRE_DB=1` Fehlschlag erzwingen). (4) `loadConfig(env)` ist eine reine Funktion, die alle Fehler sammelt und mit verständlicher Meldung (ohne Geheimnisse) abbricht.

**Primary recommendation:** `server/` als eigenständiges Paket bauen, DB-freie Logik (config, Checksumme/Dateiauflistung, App-Handler mit `app.request()`) in schnellen Tests ohne Docker prüfen, DB-Tests (Runner gegen echte Postgres) hinter einer Probe skippen, und `0001_init.sql` bewusst klein halten (nur `meta`); das Entitäten-Schema gehört in Phase 9 zusammen mit der PgEngine.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Auslieferung Frontend + CSP-Header | Frontend-Server (Node `createStaticHandler`) | CDN/Proxy in Produktion | Gleiche Allowlist und Header wie `serve.mjs`, eine Implementierung |
| `/api/health`, Fehler-Mapping | API / Backend (Hono) | — | Dünne Route, DB-Roundtrip `select 1` |
| Schema-Migrationen | Database / Storage (SQL-Dateien) | Backend (Runner beim Start/CLI) | DDL transaktional in Postgres, Runner nur Orchestrierung |
| Konfiguration/Validierung | API / Backend (`config.mjs`) | Env/Compose | Fail-fast beim Start, nie Defaults für Geheimnisse |
| Test-DB-Isolation | Database (eigener Container) | Test-Helfer | Schutz der Dev-Daten durch getrennte Instanz |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| hono | 5.0.5 | Router/Middleware, `app.request()` für Tests | Projektentscheidung (STACK.md), keine Deps `[VERIFIED: npm registry, 2026-12-24]` |
| @hono/node-server | **2.2.0** (nicht 2.1.13 aus STACK.md) | Adapter `getRequestListener`, `serve` | `latest` am 2026-12-24 ist 2.2.0; engines `node >=22.12`, peer `hono ^4 \|\| ^5.0.0-0` `[VERIFIED: npm registry]` |
| postgres (postgres.js) | 4.3.0 | SQL-Client, `sql.begin`, `sql.unsafe` | Projektentscheidung, engines `node >=18` `[VERIFIED: npm registry]` |
| PostgreSQL (Docker `postgres:18`) | 18.7 (Tag `18-bookworm` oder `18.7-bookworm` pinnen) | Datenbank | Tags `18`, `18.7`, `18-bookworm` existieren auf Docker Hub `[VERIFIED: hub.docker.com API]` |

`@hono/node-server` 2.2.0 exportiert `serve`, `createAdaptorServer`, `getRequestListener(fetchCallback, options?)` `[VERIFIED: entpackte dist/index.d.mts]`. Einen Hauptversionen-Sprung gegenüber Tutorials mit 1.x beachten; die Typdatei gegen die Nutzung prüfen.

### Supporting (nur Dev, Root; bereits vorhanden)
| Library | Version | Purpose |
|---------|---------|---------|
| `node:test` + `node:assert/strict` | Node >=24 | Server-Unit- und DB-Tests, keine Zusatzabhängigkeit |
| `node:crypto` (`createHash`) | built-in | Migrations-Checksumme |
| `--env-file-if-exists` | Node >=22.9 | `.env` optional laden; lokal unter Node 26.1.0 getestet `[VERIFIED: lokaler Lauf]` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Eigener Runner | node-pg-migrate, postgres-migrations, Flyway | Zusätzliche Abhängigkeit verletzt SRV-03; Runner ist ca. 60 Zeilen |
| DB pro Testdatei | `CREATE DATABASE ... TEMPLATE`, ein Schema pro Datei | Template erfordert Verbindungsfreiheit der Vorlage und ist komplexer; frische DB + Migrationen prüft zugleich den Runner |
| testcontainers | — | Braucht npm-Paket und Docker-Zugriff; Skip ohne Docker ist mit Compose einfacher |

**Installation (in `server/`):**
```bash
cd server
npm install --save-exact hono@5.0.5 @hono/node-server@2.2.0 postgres@4.3.0
```
`package.json` danach prüfen: kein `^`/`~` (`--save-exact` oder `.npmrc` mit `save-exact=true` in `server/`). `"engines": {"node": ">=24.7"}` (wegen späterem `crypto.argon2`), `"type": "module"`, `"private": true`.

**Version verification:** `npm view hono version` = 5.0.5, `npm view @hono/node-server version` = 2.2.0 (dist-tags: latest 2.2.0, latest-1 1.19.20), `npm view postgres version` = 4.3.0, jeweils am 2026-12-24 ohne `postinstall`-Skript; Repos github.com/honojs/hono, honojs/node-server, porsager/postgres.

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| hono | npm | mehrjährig, letzte Änderung 2026-12-22 | hoch | github.com/honojs/hono | [OK] | Approved |
| @hono/node-server | npm | mehrjährig, letzte Änderung 2026-12-24 | hoch | github.com/honojs/node-server | [OK] | Approved |
| postgres | npm | mehrjährig, letzte Änderung 2026-12-08 | hoch | github.com/porsager/postgres | [OK] | Approved |

**Removed ([SLOP]):** keine. **Flagged ([SUS]):** keine. Alle drei Namen stammen aus Projekt-Stack-Entscheidung und wurden mit `slopcheck scan <pkg> --pkg npm` geprüft (Downloadzahlen nicht ausgelesen). Kein `postinstall` bei allen drei `[VERIFIED: npm view scripts.postinstall]`.

## Architecture Patterns

### System Architecture Diagram

```
Browser ──HTTP──> server/main.mjs  (http.Server, 127.0.0.1:PORT, Default 4174)
                    │
                    ├─ Pfad /api/*  ──> getRequestListener(app.fetch)
                    │                      └─ Hono createApp({ sql, config })
                    │                           ├─ secureHeaders/CSP (gleiche Quelle tools/csp.mjs)
                    │                           ├─ GET /api/health ──> sql`select 1` ──> Postgres
                    │                           ├─ notFound/onError (JSON, keine Stack-Traces)
                    │                           └─ (Phase 10+: Auth, CSRF, Routen)
                    │
                    └─ sonst ──> createStaticHandler({root})   (Allowlist, Header wie heute)

Start:  loadConfig(process.env) ──(Fehler)──> Meldung + exit 1
          └─> postgres(DATABASE_URL) ─> migrate(sql, 'server/migrations') ─> listen

docker compose up:  db (dev, 127.0.0.1:55432, Volume)   db-test (127.0.0.1:55433, tmpfs)
Tests:  server/test/*.test.mjs ─ Probe(db-test) ─ ja: DB je Datei anlegen/migrieren/droppen
                                              └ nein: skip("Postgres nicht erreichbar ...")
```

### Recommended Project Structure
```
server/
  package.json  package-lock.json  .npmrc(save-exact=true)
  main.mjs                # Prozess: Config, Pool, Migrationen, http.Server
  app.mjs                 # createApp({ sql, config }) -> Hono (testbar per app.request)
  config.mjs              # loadConfig(env) rein, wirft ConfigError mit Liste
  db/
    pool.mjs              # createSql(config) (postgres.js, max, onnotice stumm)
    migrate.mjs           # runMigrations(sql, dir) + listMigrations(dir) (rein) + checksum()
  migrations/
    0001_init.sql
  test/
    helpers/test-db.mjs   # probeDb, createTestDb (frische *_test-DB), Schutzprüfung
    config.test.mjs       # ohne DB
    migrate-files.test.mjs# ohne DB (Sortierung, Checksumme, Lücken)
    app.test.mjs          # app.request('/api/health') mit Fake-sql, ohne DB
    migrate.db.test.mjs   # mit DB (Idempotenz, Checksummen-Drift, Rollback, Parallel)
    serve-combined.test.mjs # main-Handler: / und /api/health, CSP-Header, ohne DB (Fake-sql)
docker-compose.yml  .env.example  .gitattributes
```
Server-Tests müssen **unter `server/`** liegen: Node löst `hono`/`postgres` relativ zur importierenden Datei auf, Dateien unter `test/` im Root sehen `server/node_modules` nicht. `[VERIFIED: Node-Auflösung; Root hat keine Laufzeit-Deps]`

### Pattern 1: `createStaticHandler` aus `serve.mjs` herauslösen
**What:** Den Inhalt des `createServer(async (req,res) => {...})`-Callbacks als `export function createStaticHandler({ root })` zurückgeben; `createAppServer` wird `createServer(createStaticHandler({root}))`. Verhalten und Header bleiben byte-gleich, `test/unit/serve.test.mjs` bleibt unverändert grün (Regressionsnetz).
**Hinweis:** Der Handler lehnt heute alles außer GET/HEAD mit 405 ab. In `main.mjs` wird `/api/` **vor** dem statischen Handler abgezweigt, daher kein Konflikt. Außerdem muss `/api` und `/api/...` mit sauberen Statuscodes (JSON-404 aus Hono) antworten, nicht in die Allowlist der Statik fallen. `ALLOW` schließt `/server/` bereits aus (nur `public|src|styles|legal` plus Einzel-HTML), `server/migrations` ist also nie ausliefernbar; per Test belegen.
```js
// server/main.mjs (Skizze)
import { createServer } from 'node:http';
import { getRequestListener } from '@hono/node-server';
import { createStaticHandler } from '../scripts/serve.mjs';
const api = getRequestListener(app.fetch);
const files = createStaticHandler({ root });
createServer((req, res) =>
  /^\/api(\/|$|\?)/.test(req.url) ? api(req, res) : files(req, res),
).listen(config.port, config.host);
```
`// Source: @hono/node-server 2.2.0 dist/index.d.mts (getRequestListener)`

### Pattern 2: Migrationsrunner
**What:** Dateien `NNNN_name.sql` (genau vier Ziffern, Regex `^(\d{4})_[a-z0-9_]+\.sql$`), numerisch sortiert; Lücken, doppelte Nummern und nicht passende Namen sind Fehler. Tabelle `schema_migrations(version int PK, name text, checksum text, applied_at timestamptz default now())`.
**Ablauf:**
1. Dateien lesen, Text `\r\n -> \n`, SHA-256 hex (`createHash('sha256')`).
2. Pro Datei `sql.begin(async tx => { await tx\`select pg_advisory_xact_lock(${KEY})\`; await tx.unsafe(CREATE TABLE IF NOT EXISTS schema_migrations ...); const row = ...where version; if (row) { if (row.checksum !== sum) throw MigrationError(drift) ; return 'skipped' } await tx.unsafe(text); insert })`.
3. Vorab (vor jeder Anwendung) alle bereits angewandten Versionen gegen Dateien prüfen: geänderte Checksumme oder in DB vorhandene Version ohne Datei ergibt Abbruch mit Dateiname, Version und beiden Hashes (gekürzt).
**Warum xact-Lock statt Session-Lock:** `pg_advisory_lock` ist sitzungsgebunden und braucht bei Pool eine reservierte Verbindung; der Transaktions-Lock wird bei Commit/Rollback automatisch frei und passt zu `sql.begin`. Zwei gleichzeitige Starts serialisieren sich, der zweite sieht die Version angewandt (Test mit `Promise.all([run, run])`).
**Mehrere Statements:** `tx.unsafe(text)` ohne Parameter nutzt das einfache Query-Protokoll und erlaubt mehrere Statements `[ASSUMED]` (postgres.js-Doku zu `sql.unsafe`/`sql.file`; Plan muss einen Test mit zwei Statements in einer Datei enthalten, Alternative `sql.file`). `sql.unsafe` hier ist unkritisch, weil der Text aus dem Repo stammt, nie aus Nutzereingabe.
**Nur vorwärts, keine Down-Skripte.** `CREATE INDEX CONCURRENTLY` nicht in der Standard-Tx; falls je nötig eigene Konvention (Datei-Marker), in Phase 8 nicht umsetzen.

### Pattern 3: `loadConfig(env)`
Reine Funktion `loadConfig(env = process.env)`: liest, parst, validiert, sammelt **alle** Fehler, wirft `ConfigError` mit Mehrzeilentext (Variable, Erwartung, Beispiel). Gibt eingefrorenes Objekt zurück. Geheimnisse (`DATABASE_URL`-Passwort, `REGISTRATION_CODE`) werden in Fehlermeldungen und Logs nie ausgegeben (nur Hostteil ohne Userinfo). `main.mjs` fängt `ConfigError`, schreibt auf stderr, `process.exitCode = 1`, kein Stacktrace.

Empfohlene Variablen und Defaults (alle im `.env.example` dokumentiert; Defaults im Code **und** dort identisch, per Test abgeglichen):

| Variable | Pflicht | Default | Validierung |
|---|---|---|---|
| `DATABASE_URL` | ja | — | `postgres://`/`postgresql://`, parsebar via `new URL` |
| `PORT` | nein | `4174` | 1..65535 (4173 gehört Playwright/`serve.mjs`) |
| `HOST` | nein | `127.0.0.1` | nicht leer |
| `REGISTRATION` | nein | `code` | `open\|code\|closed` |
| `REGISTRATION_CODE` | Pflicht nur bei `code` | — | mind. 12 Zeichen; bei anderen Modi ignoriert (Warnung wenn gesetzt) |
| `SESSION_TTL_HOURS` | nein | `12` | ganze Zahl 1..720 (gleitend) |
| `SESSION_REMEMBER_DAYS` | nein | `30` | 1..365, absolutes Maximum |
| `UPLOAD_MAX_BYTES` | nein | `5242880` (= `LIMITS.attachmentBytes` in `src/data/schema.js`) | 1..50 MiB |
| `UPLOAD_MAX_PER_TASK` | nein | `10` | 1..100 |
| `COOKIE_SECURE` | nein | `false` | bool (Produktion `true`; Phase 10 nutzt es) |
| `TRUST_PROXY` | nein | `false` | bool (Phase 10 Rate-Limit) |
| `DB_POOL_MAX` | nein | `10` | 1..100 |

Der Default `REGISTRATION=code` ist fail-safe: ohne `REGISTRATION_CODE` bricht der Start ab, ein versehentlich offener Server entsteht nicht. `.env.example` setzt für Entwicklung `REGISTRATION=open`. `[ASSUMED]` — Abgleich mit dem Nutzer in SUMMARY.md ("Empfohlen: `code`"), nicht endgültig bestätigt.

### Pattern 4: `.env` laden
`server`-Skript: `node --env-file-if-exists=../.env main.mjs` bzw. aus Root `node --env-file-if-exists=.env server/main.mjs`. Prozess-Umgebung hat Vorrang vor der Datei (Node-Verhalten) `[CITED: nodejs.org/api/cli.html#--env-fileconfig]`. `docker compose` liest dieselbe `.env` im Projektroot automatisch (für `POSTGRES_PASSWORD`); eine Datei, zwei Konsumenten.

### Pattern 5: Docker Compose
- Service `db`: `image: postgres:18-bookworm` (Patch pinnen, z. B. `18.7-bookworm`), `ports: ["127.0.0.1:55432:5432"]` (nur Loopback, kein Konflikt mit lokalem 5432), benanntes Volume, `POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?In .env setzen (siehe .env.example)}`, `POSTGRES_USER`/`POSTGRES_DB` mit Defaults `join`, Healthcheck `pg_isready -U join -d join` (Intervall 2 s, Retries 15).
- Service `db-test`: gleiches Image, Port `127.0.0.1:55433:5432`, `tmpfs: /var/lib/postgresql` (schnell, kein Restzustand über Neustart), feste Wegwerf-Zugangsdaten nur für diese Loopback-tmpfs-Instanz (kein Geheimnis, keine Nutzdaten), eigener Healthcheck. Alternative Profil `test`, damit `docker compose up` nur die Dev-DB startet: `profiles: ["test"]`; Start per `docker compose --profile test up -d db-test`. Empfohlen: Profil, damit SC1 "`docker compose up` startet PostgreSQL" schlank bleibt und `db-test` per npm-Skript hochgezogen wird (`npm run db:test:up`).
- **PG-18-Volume-Pfad:** Seit Postgres-18-Images liegt das Datenverzeichnis versioniert unter `/var/lib/postgresql/<major>/docker`; das Volume wird daher auf `/var/lib/postgresql` gemountet, nicht mehr auf `/var/lib/postgresql/data` `[ASSUMED]` — beim ersten echten Compose-Lauf prüfen (Docker war beim Recherchieren nicht erreichbar).
- Kein Bind-Mount von Windows-Pfaden für Daten (NTFS-Rechte, Geschwindigkeit; PITFALLS M13), nur benannte Volumes. Init-Skripte vermeiden (CRLF-Risiko), Initialisierung läuft per Migrationen.
- `.gitattributes`: `*.sql text eol=lf`, `*.sh text eol=lf`, `*.yml text eol=lf`, `.env.example text eol=lf`.
- Locale/Sortierung: Sortierspalten bekommen explizit `COLLATE "C"` (Phase 9); optional `POSTGRES_INITDB_ARGS: "--encoding=UTF8"`. Deutsche Sortierung bleibt im Client (`Intl.Collator`). Weitergehende Locale-Wahl (builtin C.UTF-8) `[ASSUMED]`, nicht nötig für Phase 8.

### Pattern 6: Test-DB-Isolation (SRV-05)
`server/test/helpers/test-db.mjs`:
- `TEST_DATABASE_URL` (Default `postgres://join_test:join_test@127.0.0.1:55433/postgres`) zeigt auf die **Admin-DB** des Test-Containers.
- `probeDb()` verbindet mit kurzem Timeout (2 s, `connect_timeout: 2`), `select 1`; gibt `true/false`, niemals Exception.
- `createTestDb()`: Schutzprüfung (Host muss Loopback sein; erzeugter Name `join_<8 hex>_test` endet auf `_test`; die URL der erzeugten DB wird nochmals gegen `/_test$/` geprüft, sonst Abbruch vor jedem DDL), `CREATE DATABASE`, `postgres(url)` verbinden, `runMigrations`, liefert `{ sql, url, drop() }`. `drop()` schließt `sql.end()` und führt `DROP DATABASE ... WITH (FORCE)` über die Admin-Verbindung aus; Aufruf in `after()`.
- Skip-Muster: `const skip = (await probeDb()) ? false : 'Test-Postgres nicht erreichbar (npm run db:test:up); DB-Tests übersprungen'` und `describe(..., { skip })`. Mit `REQUIRE_DB=1` wirft die Probe stattdessen, damit CI nie still überspringt.
- Dev-DB wird von Tests nie berührt: eigener Container, eigener Port, Namensschutz.
- Dateien laufen parallel unproblematisch (je eigene DB); `--test-concurrency` muss nicht gesenkt werden. Phase 9 kann innerhalb einer Datei zusätzlich `TRUNCATE ... RESTART IDENTITY CASCADE` zwischen Fällen nutzen.

### Pattern 7: npm-Skripte (Root-`package.json`)
```
"server": "node --env-file-if-exists=.env server/main.mjs",
"server:dev": "node --watch --env-file-if-exists=.env server/main.mjs",
"migrate": "node --env-file-if-exists=.env server/db/migrate-cli.mjs",
"db:up": "docker compose up -d --wait db",
"db:test:up": "docker compose --profile test up -d --wait db-test",
"db:down": "docker compose down",
"test:server": "npm --prefix server test",
"test:fast": "... && npm run test:unit && npm run test:server"
```
`server/package.json`: `"test": "node --test \"test/**/*.test.mjs\""`. Installation der Server-Deps als eigener Schritt (`npm --prefix server ci`); `npm test` (Root) darf **nicht** voraussetzen, dass `server/node_modules` existiert? Das ist eine reale Entscheidung: Entweder `test:server` überspringt mit Meldung, wenn `server/node_modules` fehlt, oder `postinstall`-Kette. Empfehlung: `test:server`-Wrapper (`tools/run-server-tests.mjs`) prüft `server/node_modules/hono`, sonst klare Meldung und Exit 0 mit Hinweis `npm --prefix server ci`; mit `REQUIRE_SERVER=1` Exit 1. `docker compose up --wait` braucht ein Healthcheck (vorhanden).

### Anti-Patterns to Avoid
- Server-Tests unter Root-`test/`: `hono` nicht auflösbar.
- `--import`/Workspace-Hoisting, um das zu umgehen: bricht die Garantie "Root ohne Runtime-Deps".
- Defaults für Geheimnisse im Code (`REGISTRATION_CODE`, DB-Passwort) oder Compose-Passwort fest im Repo für die Dev-DB.
- Migrationen mit Editor-CRLF hashen (Checksumme würde je Checkout wechseln): LF normalisieren **und** `.gitattributes`.
- Eine einzige Test-DB für alle Dateien (Flakiness, M12) oder Tests gegen `DATABASE_URL` der Dev-DB.
- `hono/csrf` oder CORS-Middleware jetzt einführen: gehört in Phase 10, same-origin braucht kein CORS.
- Die CSP-Konstante duplizieren: immer `import { CSP } from '../tools/csp.mjs'`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| HTTP-Routing/Fehlerbehandlung API | Eigener Router auf `node:http` | Hono | Projektentscheidung, `app.request()` macht Tests portfreundlich |
| Node-Req/Res zu Fetch-API | Eigene Adapter | `getRequestListener` | Streams, Header, Abbruch korrekt behandelt |
| Postgres-Wire-Protokoll, Pool, Parametrisierung | `pg`-Eigenbau | `postgres` | Tagged Templates verhindern SQL-Injection per Konstruktion |
| Statische Dateien + Allowlist | Zweite Implementierung in Hono (`serveStatic`) | `createStaticHandler` aus `serve.mjs` | Eine Allowlist, ein Header-Satz, bestehende Tests |
| Hashing der Migrationen | Eigener Hash | `node:crypto` SHA-256 | Standard |

Nicht per Paket lösen, sondern selbst schreiben (bewusst, kleine Fläche): Migrationsrunner (ca. 60 Zeilen), `loadConfig`, Testhelfer.

## Runtime State Inventory

Nicht zutreffend (kein Rename/Refactor/Migration bestehender Laufzeitdaten). Lediglich Hinweis: `scripts/serve.mjs` wird refaktoriert; abhängige Konsumenten sind `playwright.config.js`, `test/unit/serve.test.mjs`, `tools/lighthouse-audit.mjs`, `test/e2e/{cls,columns,perf-inp}.spec.js` (nutzen `createAppServer`/den Prozess). Ihre Schnittstelle (`createAppServer`, `pickLang`, CLI-Start mit `PORT`) muss unverändert bleiben.

## Common Pitfalls

### Pitfall 1: Port-Kollision 4173
**Was schiefgeht:** Playwright startet `serve.mjs` auf 4173 mit `reuseExistingServer: false`; läuft dort schon etwas, bricht der Lauf ab. **Vermeiden:** Server-Default 4174, Postgres 55432/55433. E2E-Tests der späteren Phasen bekommen einen eigenen Playwright-`webServer` (Projekt `server`), nicht den Frontend-Server. Hinweis: `helpers.js` hat `BASE` und die Fremd-Request-Prüfung hart auf `127.0.0.1:4173`; ein Server-Projekt braucht Parametrisierung (nicht Phase 8, aber Plan sollte den Server-E2E für SC1 per eigenem Test/Skript lösen, siehe Validation).
### Pitfall 2: CRLF in SQL/Compose unter Windows
Checksummen springen, Container-Skripte brechen. **Vermeiden:** `.gitattributes`, LF-Normalisierung im Hash, Test mit CRLF-Variante derselben Datei gleicher Checksumme.
### Pitfall 3: Parallele Server-Starts bei Migration
Zwei Prozesse legen `schema_migrations` gleichzeitig an oder wenden dieselbe Datei doppelt an. **Vermeiden:** Lock vor `CREATE TABLE IF NOT EXISTS` innerhalb der Tx; Test mit `Promise.all`.
### Pitfall 4: Verbindungs-Hänger statt Meldung
`postgres.js` verbindet lazy; ein falsches `DATABASE_URL` zeigt sich erst bei der ersten Query, oder `docker`-DB noch nicht bereit. **Vermeiden:** Beim Start sofort `select 1` mit Timeout, bei Fehler verständliche Meldung ("Datenbank unter host:port nicht erreichbar; läuft `docker compose up`?"), kein Passwort in der Meldung. `connect_timeout` setzen; `127.0.0.1` statt `localhost` (IPv6-Falle, PITFALLS M13).
### Pitfall 5: Geheimnisse im Repo
`.env` muss in `.gitignore` (aktuell **nicht** enthalten; `.env*` fehlt). **Vermeiden:** `.env` und `.env.*` ignorieren, `!.env.example`; Test, der `.env.example` auf realistische Geheimnisse prüft (Platzhalter `change-me`) und mit `git check-ignore .env` in der Verifikation.
### Pitfall 6: `npm test` bricht ohne Docker oder ohne `server/node_modules`
Siehe Pattern 6/7: Probe plus Skip, Wrapper für fehlende Server-Deps. Test, der belegt: Lauf ohne erreichbare DB endet mit Exit 0 und enthält die Skip-Meldung.
### Pitfall 7: Hono-Defaultantworten ohne Sicherheitsheader
404/500 aus Hono tragen sonst keine CSP/nosniff (PITFALLS M11). **Vermeiden:** globale Middleware (`hono/secure-headers` oder eigene, mit `CSP` aus `tools/csp.mjs`), plus `notFound` und `onError` im selben Header-Satz; Test: Header auf `/api/health`, `/api/gibtsnicht`, Fehlerfall. Antworten der API mit `Cache-Control: no-store`.
### Pitfall 8: Windows-Dateipfade im Runner
`readdir` + `join` + `pathToFileURL` korrekt nutzen; Migrationspfad relativ zu `import.meta.url`, nie `process.cwd()`.

## Code Examples

### Checksumme und Datei-Liste (rein, ohne DB)
```js
import { createHash } from 'node:crypto';
export const checksum = (text) =>
  createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex');
const NAME_RE = /^(\d{4})_[a-z0-9_]+\.sql$/;
// listMigrations: readdir, filter NAME_RE (nicht passende .sql -> Fehler), sort, Lücken/Dubletten prüfen
```

### Health-Route
```js
// server/app.mjs
export function createApp({ sql, config }) {
  const app = new Hono();
  app.use('*', securityHeaders());           // CSP aus tools/csp.mjs, nosniff, no-store
  app.get('/api/health', async (c) => {
    await sql`select 1`;                     // schlägt fehl -> onError -> 503 {error:'db_unavailable'}
    return c.json({ status: 'ok' });
  });
  app.notFound((c) => c.json({ error: 'not_found' }, 404));
  app.onError((err, c) => c.json({ error: 'internal' }, 500)); // nie err.message ausgeben, nie Body/Header loggen
  return app;
}
```
`// Source: Hono-Muster (app.request für Tests), [CITED: hono.dev]; Details beim Implementieren per Context7 verifizieren`

### Drift-Test (DB)
```js
await runMigrations(sql, dirWith('0001_a.sql: create table t(a int);'));
await assert.rejects(() => runMigrations(sql, dirWith('0001_a.sql: create table t(a int, b int);')), /Checksum/i);
```

## State of the Art

| Alt | Neu | Auswirkung |
|-----|-----|-----------|
| `@hono/node-server` 1.x | 2.x (latest 2.2.0) | API-Beispiele aus Tutorials gegen `index.d.mts` prüfen |
| Postgres-Image Datenverzeichnis `/var/lib/postgresql/data` | PG 18: Mount `/var/lib/postgresql` | Compose-Volume anpassen `[ASSUMED]` |
| `dotenv`-Paket | `node --env-file` / `--env-file-if-exists` | Keine Abhängigkeit nötig |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `tx.unsafe(text)` ohne Parameter erlaubt mehrere Statements (einfaches Protokoll) | Pattern 2 | Runner müsste `sql.file` oder Statement-Split nutzen; Test im Plan fängt es ab |
| A2 | PG-18-Image erwartet Volume-Mount auf `/var/lib/postgresql` | Pattern 5 | Container startet mit Fehlermeldung zum Mountpunkt; im ersten Compose-Lauf prüfen |
| A3 | Default `REGISTRATION=code` (Fail-safe), `.env.example` mit `open` | Pattern 3 | Nutzer wünscht anderen Default; reine Konfigurationsänderung |
| A4 | Ports 4174 (Server), 55432/55433 (Postgres) sind auf Nutzer-Rechner frei | Pitfall 1 | Konfliktfall: per Env überschreibbar machen (`DB_PORT`, `PORT`) |
| A5 | Sitzungsdauer 12 h gleitend / 30 Tage remember, Upload 5 MiB / 10 pro Task | Pattern 3 | Nur Defaults, aus SUMMARY.md übernommen; in Phase 10/11 bestätigen |
| A6 | `0001_init.sql` nur `meta`-Tabelle, Entitäten in Phase 9 | Summary | Roadmap-Wortlaut "Schema-Migrationen" könnte Entitäten erwarten; Alternative: Entitäten schon in 0001 (Gefahr von Umbau bei PgEngine-Mapping) |

## Open Questions

1. **Server-E2E für SC1 (Konsole ohne CSP-Verstöße)**
   - Bekannt: Playwright-Config hat nur das Frontend-Projekt, Helper `collectNetwork` ist auf 4173 fixiert.
   - Unklar: eigenes Playwright-Projekt oder Node-Test, der die Header prüft.
   - Empfehlung: Node-Test (`server/test`) prüft Header (CSP-String identisch zu `tools/csp.mjs`) für `/`, `/board`, `/api/health`; zusätzlich ein einmaliger manueller/Playwright-Check "Konsole leer" als Checkpoint (braucht laufendes Docker). Ein E2E-Projekt `server` kann in Phase 11 entstehen.
2. **Soll `0001_init.sql` schon Entitäten enthalten?** Siehe A6, Empfehlung: nein.
3. **Migration beim Serverstart automatisch oder nur per `npm run migrate`?** Empfehlung: beim Start automatisch (Advisory-Lock macht es sicher), zusätzlich CLI; Flag `MIGRATE_ON_START=true` Default `true` optional.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | alles | ✓ | 26.1.0 (engines >=24) | — |
| npm | Installation | ✓ | vorhanden | — |
| Docker CLI | SRV-01, DB-Tests | ✓ | 29.6.1 | — |
| Docker-Daemon (Docker Desktop) | `docker compose up`, DB-Tests | **✗ (Daemon nicht gestartet)** | — | Phase-Verifikation: DB-abhängige Kriterien als `checkpoint:human-verify`; DB-Tests skippen automatisch |
| `psql` / `pg_isready` lokal | optional | ✗ | — | Nicht nötig, `pg_isready` läuft im Container |
| MSEdge (Playwright-Kanal `edge`) | E2E | vorhanden (bestehende Suite) | — | — |

**Blockierend ohne Fallback:** keiner für Planung. **Ausführung** der DB-Kriterien (SC1 Postgres-Teil, SC2 gegen echte DB, SC4) setzt gestartetes Docker Desktop voraus; Plan soll das als manuellen Verifikationsschritt markieren. Alles andere (Config, Checksummen-Logik, `app.request`, Header, Skip-Verhalten) ist ohne Docker automatisiert testbar.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` + `node:assert/strict` (Node 26.1.0 lokal) |
| Config file | keine; `server/package.json` Skript `test` |
| Quick run command | `npm --prefix server test` bzw. `node --test server/test/config.test.mjs` |
| Full suite command | `npm test` (Root: lint, contrast, deps, unit, server, e2e, perf) |

Bestand: `npm run test:unit` = `node --test "test/unit/**/*.test.mjs"` (502 Tests laut Summary), `npm run deps` = `tools/check-deps.mjs`, ESLint (`eslint .`) deckt `server/` nur mit Ergänzung ab (Node-Globals-Block um `server/**` erweitern; `server/node_modules` ist per ESLint-Default ignoriert).

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SRV-01 | `/api/health` 200 `{status:'ok'}` per `app.request` (Fake-sql) | unit | `node --test server/test/app.test.mjs` | ❌ Wave 0 |
| SRV-01 | Kombinierter Handler: `/` und `/board` aus Statik, `/api/health` aus Hono, `/server/migrations/...` 404, CSP-Header `=== CSP` aus `tools/csp.mjs` auf beiden Pfaden und auf API-404/500 | integration (Port 0) | `node --test server/test/serve-combined.test.mjs` | ❌ Wave 0 |
| SRV-01 | `serve.mjs`-Refactor ohne Verhaltensänderung | unit (bestehend) | `node --test test/unit/serve.test.mjs` | ✅ |
| SRV-01 | `docker compose config` valide, Port-Bindung nur Loopback | smoke | `docker compose config -q` (braucht nur CLI) | ❌ Wave 0 |
| SRV-01 | Echter Start + Konsole ohne CSP-Verstoß | manual/E2E | `npm run db:up && npm run server`, Browser-Konsole | manuell (Checkpoint) |
| SRV-02 | Dateinamen/Sortierung/Lücken/Dubletten, Checksumme LF/CRLF-gleich | unit | `node --test server/test/migrate-files.test.mjs` | ❌ Wave 0 |
| SRV-02 | Zweiter Lauf ändert nichts; editierte angewandte Migration wird abgelehnt; fehlerhafte Migration rollt komplett zurück; paralleler Doppellauf | db | `node --test server/test/migrate.db.test.mjs` | ❌ Wave 0 |
| SRV-03 | `server/package.json` hat genau 3 exakt gepinnte `dependencies`, keine anderen Dep-Felder; Root bleibt leer; Server-Imports nur relativ/`node:`/3 Pakete | unit | `node --test test/unit/check-deps.test.mjs` (Datei prüfen/erweitern) + `npm run deps` | ⚠ Test-Datei prüfen, erweitern |
| SRV-05 | Schutzprüfung verweigert Nicht-`_test`-DB; DB-Tests hinterlassen keine `*_test`-Datenbanken; ohne DB: Skip mit Meldung, Exit 0 | db + unit | `node --test server/test/test-db.test.mjs`; Lauf mit unerreichbarem `TEST_DATABASE_URL` | ❌ Wave 0 |
| SRV-06 | Defaults, Pflicht-Fehlerliste, `REGISTRATION=code` ohne Code bricht ab, Meldung enthält kein Passwort, `.env.example`-Defaults = Code-Defaults, `.env` ignoriert | unit | `node --test server/test/config.test.mjs` | ❌ Wave 0 |

### Sampling Rate
- **Per Task-Commit:** `npm --prefix server test` (ohne Docker unter ca. 5 s) plus `npm run lint`
- **Per Wave-Merge:** `npm run test:fast` inklusive `test:server` und `npm run deps`
- **Phase Gate:** `npm test` grün; zusätzlich manuell mit laufendem Docker: `db:up`, `db:test:up`, `test:server` ohne Skips, SC1-Browserprüfung

### Wave 0 Gaps
- [ ] `server/` Gerüst: `package.json`, `.npmrc`, Lockfile, `npm --prefix server ci`
- [ ] `server/test/helpers/test-db.mjs` und die oben genannten Testdateien
- [ ] Wrapper für `test:server`, falls `server/node_modules` fehlt
- [ ] `check-deps`-Erweiterung (Server-Paket-Allowlist, Import-Scan `server/**/*.mjs`) mit Tests
- [ ] `.gitignore` (`.env`, `.env.*`, `!.env.example`), `.gitattributes`
- [ ] `eslint.config.js`: `server/**` unter Node-Globals

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | nein (Phase 10) | — |
| V3 Session Management | nein (Phase 10) | — |
| V4 Access Control | nein (Phase 10), aber Default-deny-Grundsatz vormerken | — |
| V5 Input Validation | ja, für Konfiguration | `loadConfig` mit strikter Typ-/Bereichsprüfung |
| V6 Cryptography | ja, Checksumme (kein Sicherheitsziel) | `node:crypto` SHA-256 |
| V14 Config | ja | keine Geheimnisse im Repo, Loopback-Bindung, fail-fast |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Geheimnisse im Repo / in Logs | Information Disclosure | `.env` ignoriert, `.env.example` nur Platzhalter, Redaktion in Fehlermeldungen |
| Test gegen Produktiv-/Dev-DB (Datenverlust) | Tampering | Eigener Container/Port, `_test`-Namensschutz, Loopback-Pflicht |
| Auslieferung von `server/` oder Migrationen über Statik | Information Disclosure | Statik-Allowlist (`ALLOW`) bleibt unverändert, Test auf `/server/...` 404 |
| SQL-Injection | Tampering | Tagged Templates; `sql.unsafe` nur für Repo-eigene Migrationstexte |
| Fehlende Header auf API-Fehlern | Tampering/Info | globale Header-Middleware plus `notFound`/`onError` |
| DB-Port im LAN erreichbar | Elevation | Compose-Bindung `127.0.0.1:...` |
| Stacktrace/Fehlertexte nach außen | Information Disclosure | `onError` liefert generischen JSON-Fehler, Details nur serverseitig ohne Bodies/IPs |

## Project Constraints (from CLAUDE.md)

- Frontend ohne Laufzeit-Abhängigkeiten, nativer Stack; `check-deps` muss grün bleiben. Server-Deps sind nur in `server/package.json` erlaubt.
- Zero-Dep-Dev-Server `scripts/serve.mjs` bleibt erhalten und abhängigkeitsfrei.
- DSGVO: keine Drittanbieter-Requests, keine unnötigen Cookies, Datensparsamkeit (Logs ohne IP/E-Mail/Body).
- Performance und a11y-Constraints unverändert (diese Phase hat keine UI).
- Nutzerausgaben ausschließlich Deutsch; Fehlermeldungen des Servers und `.env.example`-Kommentare daher auf Deutsch.
- Autonomer Lauf: keine Rückfragen, MORNING-CHECKS sammeln, nie pushen (aus Memory). Offene Punkte (A2, A3, Docker-Daemon) als MORNING-CHECK vormerken.
- GSD-Workflow: Änderungen nur über GSD-Befehle.

## Sources

### Primary (HIGH confidence)
- Repo-Ist-Stand: `scripts/serve.mjs`, `tools/csp.mjs`, `tools/check-deps.mjs`, `playwright.config.js`, `eslint.config.js`, `package.json`, `test/unit/serve.test.mjs`, `test/e2e/helpers.js`, `src/data/schema.js`, `docs/hosting-headers.md`, `.gitignore`
- `npm view` am 2026-12-24 für hono, @hono/node-server, postgres (Version, engines, peerDependencies, `scripts.postinstall`, Repo)
- Entpacktes `@hono/node-server@2.2.0` (`dist/index.d.mts`: `serve`, `createAdaptorServer`, `getRequestListener`)
- Docker Hub API: Tags `18`, `18.7`, `18-bookworm`, `18.7-bookworm`
- Lokaler Lauf: Node 26.1.0 `--env-file-if-exists`; Docker-Daemon nicht erreichbar

### Secondary (MEDIUM confidence)
- `.planning/research/{SUMMARY,ARCHITECTURE,PITFALLS}.md` (M7, M8, M11, M12, M13)
- slopcheck `scan --pkg npm`: alle drei [OK]

### Tertiary (LOW confidence / ASSUMED)
- postgres.js `unsafe` mit mehreren Statements (A1), PG-18-Mountpfad (A2)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, Versionen live geprüft; einzige Abweichung ist `@hono/node-server` 2.2.0 statt 2.1.13
- Architecture: MEDIUM-HIGH, Refactor von `serve.mjs` direkt am Ist-Code abgeleitet; Hono-Header-Middleware-Details bei Implementierung gegen Docs prüfen
- Pitfalls: MEDIUM-HIGH

**Research date:** 2026-12-24
**Valid until:** 2027-01-23 (30 Tage; Docker-Tag und Hono-Minor schneller beobachten)
