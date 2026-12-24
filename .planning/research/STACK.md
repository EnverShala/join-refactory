# Technology Stack – Milestone v2.0 Backend

**Projekt:** Join (Refactoring 2026), v2.0 Backend – gemeinsames Board
**Recherchiert:** 2026-12-24
**Umfang:** nur NEUE Fähigkeiten (Server, DB, Auth, Sync). Das Frontend-Stack aus v1.0 bleibt unverändert und wird nicht neu bewertet.
**Gesamt-Confidence:** HIGH für Versionen und Bibliotheken (per `npm view` am 2026-12-24 geprüft), MEDIUM für Argon2-Parameter und Safari-/Localhost-Cookie-Verhalten.

## Leitlinie

Das Frontend bleibt laufzeit-abhängigkeitsfrei. Der Server bekommt **genau drei Laufzeit-Abhängigkeiten**: `hono`, `@hono/node-server`, `postgres`. Alles andere (Hashing, Sessions, CSRF, Validierung, Rate Limiting, Migrationen) ist mit Node-Bordmitteln und Hono-Middleware (im `hono`-Paket enthalten) lösbar und wird bewusst selbst geschrieben (je 10 bis 60 Zeilen).

## Empfohlener Stack

### Server-Laufzeit

| Technologie | Version (exakt pinnen) | Zweck | Warum | Confidence |
|---|---|---|---|---|
| Node.js | **26.x (LTS seit 2026-10-28)**, Mindestversion `>=24.7` | Laufzeit | Node 26 ist laut endoflife.date seit 2026-10-28 LTS (EOL 2029-04), also identisch zur lokalen 26.1. Node 24 (LTS, EOL 2028-04) bleibt zulässig. Untergrenze 24.7 wegen `crypto.argon2` (siehe unten). `engines` in `package.json` von `>=24` auf `>=24.7` anheben. Hono verlangt nur `>=22.12`. | HIGH |
| `hono` | **5.0.5** (latest, 2026-12-22) | Router, Middleware, Request/Response | Web-Standard-APIs, null Abhängigkeiten, ca. 0,7 MB entpackt inkl. aller Middleware, nur genutzte Module werden geladen. Enthält `hono/cookie`, `hono/secure-headers`, `hono/body-limit`, `hono/validator`, `hono/logger`, `hono/etag`, `hono/timing` (im Paket verifiziert). Tag `next` ist 5.0.0-rc.1, nicht verwenden. | HIGH |
| `@hono/node-server` | **2.1.13** (peer `hono ^4 \|\| ^5.0.0-0`, Node `>=18`) | Adapter `serve()` für `node:http` | Offizieller Adapter. **Achtung:** Hauptversion 2 ist aktuell (alte 1.19.x nur für Bestand). Nicht von älteren Tutorials mit 1.x-API leiten lassen, beim Setup die Doku/Context7 der 2.x prüfen. Optional zusätzlich `serveStatic` nicht nutzen (statische Dateien liefert weiter `serve.mjs` bzw. der Reverse Proxy). | HIGH |
| `postgres` (postgres.js) | **4.3.0** (ESM, keine Abhängigkeiten, ca. 0,33 MB) | Postgres-Treiber | Tagged-Template-Queries sind per Konstruktion parametrisiert (SQL-Injection-sicher), eingebauter Pool, `sql.begin()` für Transaktionen, `sql.unsafe` nur für Migrationsdateien. Spricht für die Linie "wenig Code, keine Deps". Kein ORM. | HIGH |
| PostgreSQL | **18** (Docker-Image `postgres:18-alpine`; 17 ebenfalls fein) | Datenbank | Nur ein Image-Tag; vor dem Anlegen des Compose-Files den aktuellen Major bei hub.docker.com bestätigen (nicht geprüft). `gen_random_uuid()` ist seit PG 13 eingebaut, keine Extension nötig. | MEDIUM |
| Docker Compose | lokal vorhanden (Docker 29.6.1) | Dev- und Test-DB | Zwei Datenbanken auf einem Container (`join_dev`, `join_test`) oder zwei Services; Test-DB mit `tmpfs`-Datenverzeichnis für Geschwindigkeit. | HIGH |

### Passwort-Hashing: `node:crypto` Argon2id (nicht `argon2`-npm)

**Empfehlung: `crypto.argon2()` aus Node (hinzugefügt in v24.7.0, im Node-24-API-Doc verifiziert).** Argon2id, die moderne OWASP-Empfehlung, ohne native Abhängigkeit.

- Warum nicht das npm-Paket `argon2` (0.45.3) oder `@node-rs/argon2` (2.2.2): beide ziehen native Binaries (Prebuilds, `node-gyp`-Risiko bei neuer Node-Version, Supply-Chain-Fläche). Das widerspricht "keine Abhängigkeiten" ohne Gegenwert.
- Warum nicht `scrypt`: funktioniert und ist ebenfalls in Node, aber Argon2id ist die Standardempfehlung und im Projekt ausdrücklich genannt ("Argon2/scrypt"). Da Node 24.7+ es kann, entfällt der Grund für den Rückfall. **scrypt bleibt der dokumentierte Fallback**, falls `crypto.argon2` sich als instabil erweist (Stabilitätsstufe konnte ich im Doc nicht ablesen, daher MEDIUM).
- Immer die **asynchrone** Variante `crypto.argon2()` verwenden (läuft im libuv-Threadpool, blockiert den Event Loop nicht). `argon2Sync` nur in Tests/Skripten. Gemessen lokal: ca. 29 ms pro Hash bei `m=19456 KiB, t=2, p=1`.
- Parameter-Start (OWASP-Mindestprofil): `memory: 19456` (KiB), `passes: 2`, `parallelism: 1`, `tagLength: 32`, `nonce`: 16 Zufallsbytes. Gerne höher (z. B. 46 MiB, t=1), solange Login < ca. 200 ms bleibt. Parameter in den Hash-String schreiben, damit sie später erhöht werden können (Rehash beim Login).
- Speicherformat: PHC-String `$argon2id$v=19$m=19456,t=2,p=1$<salt-b64>$<hash-b64>` (ca. 15 Zeilen Format/Parse-Code). Vergleich mit `crypto.timingSafeEqual`.
- Schutz vor Hash-DoS: Passwort-Länge begrenzen (min. 8, max. 128 Zeichen, Unicode-NFKC), und Hash-Berechnungen über eine einfache Concurrency-Grenze (z. B. max. 4 parallel) laufen lassen, sonst saturiert Login-Flooding Threadpool und RAM.
- Bei unbekanntem Nutzer trotzdem einen Dummy-Hash berechnen (gleiche Antwortzeit, kein User-Enumeration-Leck über Timing). Fehlermeldung beim Login immer generisch.

### Sessions in Postgres (selbst gebaut, keine Library)

| Aspekt | Entscheidung | Warum |
|---|---|---|
| Token | 32 Bytes `crypto.randomBytes`, base64url | 256 Bit Entropie, kein JWT. Serverseitige Sessions sind widerrufbar (Logout, Passwortwechsel). |
| Speicherung | Tabelle `sessions(id_hash bytea pk, user_id, created_at, last_seen_at, expires_at)`; **nur der SHA-256-Hash des Tokens** wird gespeichert | Ein DB-Leak liefert keine nutzbaren Session-Tokens. SHA-256 genügt, da das Token hochentropisch ist (kein langsamer Hash nötig). |
| Cookie | `HttpOnly; Secure; SameSite=Lax; Path=/`, Name in Prod `__Host-join_sid`, kein `Domain`, `Max-Age` gesetzt | `hono/cookie` (`setCookie`/`getCookie`) deckt das ab, `prefix: 'host'` wird unterstützt. Ein Cookie, das für die Anmeldung zwingend ist, braucht kein Banner (§ 25 Abs. 2 TDDDG). |
| Laufzeit | Gleitend 14 bis 30 Tage, absolutes Maximum; `last_seen_at` nur höchstens alle ca. 5 Minuten schreiben | Verhindert einen DB-Write pro Polling-Request. |
| Passwort ändern | Alle anderen Sessions des Nutzers löschen, aktuelle neu ausstellen (Session-Rotation) | Standardmaßnahme gegen übernommene Sessions. Gleiches bei Login (neue ID). |
| Aufräumen | `DELETE FROM sessions WHERE expires_at < now()` beim Start und per `setInterval` (stündlich) | Kein Cron, kein `pg_cron`. |
| Localhost-Falle | `__Host-`/`Secure` setzt HTTPS voraus. Chromium und Firefox behandeln `http://localhost` als sicheren Kontext, **Safari nicht verlässlich**. Daher Konfig `COOKIE_SECURE`/Prefix nur in Prod, in Dev ohne Prefix und ohne `Secure`. | MEDIUM, vor dem WebKit-E2E prüfen. |

### CSRF: Origin-/Fetch-Metadata-Prüfung, keine Tokens

**Wichtiger Befund:** Hono-eigenes `hono/csrf` (im Paket geprüft) schützt **nur** Requests mit den Content-Types `application/x-www-form-urlencoded`, `multipart/form-data` und `text/plain` (und fehlendem Content-Type). **JSON-POSTs werden NICHT geprüft.** Es allein zu verwenden wäre für eine JSON-API wirkungslos.

Empfehlung (drei Schichten, alle ohne Abhängigkeit):
1. `SameSite=Lax` am Cookie (blockiert Cross-Site-POST/PUT/PATCH/DELETE im Browser).
2. Eigene Middleware (ca. 12 Zeilen) für **alle** nicht-sicheren Methoden: erlauben, wenn `Sec-Fetch-Site` `same-origin` ist, sonst `Origin` muss gleich dem eigenen Origin (Konfig `PUBLIC_ORIGIN`) sein; sonst 403. Kein Origin und kein Sec-Fetch-Site: ablehnen (Browser senden bei Mutationen immer eines von beiden).
3. Nur `Content-Type: application/json` für Mutationen akzeptieren (415 sonst). Das erzwingt außerdem einen CORS-Preflight bei fremden Origins. **Kein CORS** konfigurieren: Frontend und API laufen same-origin.

Same-Origin sicherstellen: In Prod liefert der Reverse Proxy (nginx/Caddy) Frontend und `/api/*` unter einer Domain. In Dev proxyt `scripts/serve.mjs` `/api` an den Hono-Port (ca. 15 Zeilen mit `node:http`/`fetch`), damit Cookies, CSP (`default-src 'self'`) und E2E ohne CORS funktionieren. `connect-src` muss nicht angefasst werden.

### Validierung: handgeschrieben, geteilt mit dem Frontend

**Empfehlung: handgeschriebene Validatoren, keine Valibot/Zod.** Valibot 1.6.0 und Zod 4.6.7 sind aktuell, aber:
- Das Frontend hat bereits `src/data/schema.js` mit Entitäts-Validierung und Normalisierung. Dieselbe Logik muss serverseitig laufen (Server darf dem Client nie vertrauen). Das ist Wiederverwendung, kein Neubau.
- Eine Schema-Library wäre eine zusätzliche Abhängigkeit, deren Typen mit JSDoc nur umständlich zusammenspielen (Zod/Valibot sind TS-first).
- Der Entitätsumfang ist klein (Task, Spalte, Label, Kontakt, Nutzer, Auth-Bodies).

Umsetzung: reine Funktionen `parseX(input) -> { ok, value } | { ok:false, errors }` im geteilten Modul, `hono/validator` nur als dünner Adapter (`validator('json', ...)`), plus `hono/body-limit` (z. B. 64 kB für JSON, höhere Grenze nur für den Import-Endpoint). Wenn die Zahl der Schemas später deutlich wächst, wäre **Valibot** (tree-shakable, kleiner) die Option, nicht Zod. Jetzt nicht.

### Rate Limiting: eigene kleine In-Memory-Begrenzung

**Empfehlung: eigene Middleware (ca. 30 Zeilen), keine `hono-rate-limiter` (0.5.5).**
- Ein einzelner Node-Prozess, eine Instanz: ein `Map`-basierter Fixed-/Sliding-Window-Zähler genügt. Periodisch abgelaufene Einträge löschen.
- Nur auf sensible Routen: `POST /api/auth/login`, `/register`, `/password` (z. B. 10 Versuche je 15 Minuten je IP **und** je E-Mail-Adresse, damit verteilte Angriffe auf ein Konto auch gebremst werden), Antwort `429` mit `Retry-After`.
- Client-IP: `@hono/node-server` liefert die Socket-Adresse über `getConnInfo`. Hinter einem Reverse Proxy `X-Forwarded-For` nur lesen, wenn `TRUST_PROXY=true` konfiguriert ist, sonst ist die Begrenzung per Header umgehbar.
- Skalierung auf mehrere Instanzen (nicht in v2.0): Zähler in Postgres (`UNLOGGED`-Tabelle) verlagern, Schnittstelle der Middleware bleibt gleich.
- DSGVO: IPs nur flüchtig im Speicher, nicht in der DB loggen; Logger ohne IP-Persistenz konfigurieren.

### Weitere Server-Querschnitte (Bordmittel)

| Thema | Lösung |
|---|---|
| Sicherheits-Header der API | `hono/secure-headers` (Header-Vorgaben des Projekts stehen in `docs/hosting-headers.md`), `Cache-Control: no-store` auf Auth- und Board-Antworten. |
| Konfiguration | `node --env-file=.env` (eingebaut), keine `dotenv`-Library. Pflichtvariablen beim Start validieren (`DATABASE_URL`, `PUBLIC_ORIGIN`, `COOKIE_SECURE`, `TRUST_PROXY`). |
| Logging | `hono/logger` bzw. `console` mit JSON-Zeile, ohne Passwörter, Tokens, IPs. |
| Fehlerformat | Einheitliche JSON-Fehler mit denselben Codes wie `src/data/errors.js` (`NOT_FOUND`, `CONFLICT`, `VALIDATION`), damit `HttpRepository` sie 1:1 auf die bestehenden Repository-Fehler abbildet. |
| Graceful Shutdown | `SIGTERM`: Server schließen, `sql.end({ timeout: 5 })`. |
| Polling-Abgleich | `GET /api/board?since=<revision>`: ein globaler Zähler `board_revision` (monoton, bei jeder Mutation in derselben Transaktion erhöht); bei unverändert `304`/leerer Delta-Antwort. `hono/etag` oder eigener `ETag` aus der Revision. Kein WebSocket/SSE (Out of Scope). Frontend: `setInterval` mit `visibilitychange`-Pausierung, Backoff bei Fehlern. |
| Optimistisches Locking | `UPDATE ... SET version = version + 1 WHERE id = $1 AND version = $2 RETURNING *`; 0 Zeilen: 409 mit aktuellem Stand. Auch `moveTask` bekommt eine erwartete Version (löst die "Last-Write-Wins ⚠️ Revisit"-Notiz). Fractional-Index-Berechnung bleibt wie im Frontend. |

### Migrationen ohne ORM: nummerierte `.sql`-Dateien, eigener Runner

**Empfehlung: ca. 50-Zeilen-Runner (`server/migrate.mjs`), keine Library** (`node-pg-migrate`, `dbmate`, Drizzle-Kit wären Zusatzgewicht bzw. zusätzliche Binary).
- Dateien `server/migrations/0001_init.sql`, `0002_...sql` (vierstellig, aufsteigend, **nur vorwärts**, bereits ausgelieferte Dateien nie ändern).
- Tabelle `schema_migrations(version text pk, checksum text, applied_at timestamptz)`; SHA-256-Checksumme der Datei, Abbruch bei Abweichung (erkennt nachträglich editierte Migrationen).
- Pro Datei eine Transaktion über `sql.begin(tx => tx.unsafe(fileContent))` (`unsafe` ist hier unproblematisch, die Quelle ist eine Repo-Datei, kein Nutzerinput; Mehrfach-Statements gehen über `unsafe` ohne Parameter).
- Parallelstart absichern mit `pg_advisory_lock(<konstante>)`.
- Schema von Beginn an: UUID-Primärschlüssel (`uuid default gen_random_uuid()`, Client kann UUID vorgeben wie im IndexedDB-Repository), `version int not null default 1`, `position text` (Fractional Index, `COLLATE "C"` für korrekte Sortierung!), `created_at/updated_at timestamptz`, Fremdschlüssel mit definiertem `ON DELETE`-Verhalten. Anhänge als `bytea` in eigener Tabelle (Blob-Grenze/Body-Limit beachten) oder Dateisystem; Entscheidung gehört in die Anhang-Phase.
- Test-DB: derselbe Runner gegen `join_test`.

### Tests gegen echtes Postgres

| Aspekt | Entscheidung | Warum |
|---|---|---|
| Framework | `node:test` (bestehend) | Keine neue Abhängigkeit, wie v1.0. |
| DB | Docker-Service `postgres-test` (Port z. B. 5433, `tmpfs`, `fsync=off`), Datenbank `join_test` | Echte Postgres-Semantik (Constraints, Transaktionen, Locking). Kein pg-mem, kein Testcontainers (zusätzliche Abhängigkeit und Docker-API). |
| Isolation | App-Fabrik `createApp({ sql, config })`; pro Testdatei `TRUNCATE ... RESTART IDENTITY CASCADE` in `beforeEach` oder pro Datei ein eigenes Schema (`SET search_path`) | `node --test` startet Dateien parallel in Prozessen, ohne Isolation entstehen Race Conditions. Alternativ `--test-concurrency=1` für die DB-Tests. |
| Request-Ebene | `app.request('/api/...')` direkt gegen die Hono-App ohne Port (Hono-Standard) | Schnell, kein Netzwerk. Cookies im Test per kleinem Jar-Helfer mitführen. |
| Contract-Suite | Bestehende `test/contract/cases.mjs` gegen `HttpRepository` laufen lassen, Server auf Zufallsport, `fetch` mit Cookie-Helfer | Genau der Zweck der Contract-Suite aus v1.0; belegt `delete()`-Snapshot, `restoreDeleted()`, `NOT_FOUND`, Versionen. |
| E2E | Playwright `webServer` startet Server plus `serve.mjs`; Multi-User-Test mit zwei Browser-Contexts (Konflikt, Polling) | Gleiche Tools wie bisher. |
| Skripte | `npm run db:up`, `db:migrate`, `test:server`; Test überspringt mit klarer Meldung, wenn die DB nicht erreichbar ist | Schnelle Tests (`test:fast`) bleiben ohne Docker lauffähig. |

### Ordnerstruktur: ein Repo, ein Lockfile, geteilter Code

**Empfehlung: kein Monorepo-Tooling, ein npm-Workspace `server/` plus Ordner `shared/`.**

```
/ (Repo-Root, Frontend wie bisher)
├─ src/                 Frontend (unverändert; neu: src/data/http-engine.js bzw. http-repository.js)
├─ shared/              NEU: reiner, DOM- und Node-freier ES-Modul-Code mit JSDoc-Typen
│  ├─ types.js          @typedef für Task, Column, Label, Contact, User, Fehlercodes
│  ├─ schema.js         Validierung/Normalisierung (aus src/data/schema.js verschoben)
│  ├─ errors.js         Fehlerklassen/-codes (aus src/data/errors.js)
│  └─ fractional-index.js
├─ server/              NEU, eigenes package.json (workspace)
│  ├─ package.json      dependencies: hono, @hono/node-server, postgres (exakt gepinnt)
│  ├─ src/              app.mjs (createApp), index.mjs (serve), routes/, auth/, db/
│  ├─ migrations/       0001_init.sql ...
│  └─ test/             node:test gegen Postgres
├─ compose.yaml         NEU: postgres + postgres-test
└─ scripts/serve.mjs    Frontend-Dev-Server (+ /api-Proxy, + /shared/ in der ALLOW-Liste)
```

Gründe und Integration:
- **Geteilte Typen per JSDoc** (`// @ts-check`, `@typedef` und `@import`-Syntax in JSDoc), kein TypeScript-Build. `shared/` wird vom Browser direkt als ES-Modul geladen (`/shared/...`), deshalb `ALLOW` in `scripts/serve.mjs` und den Build (`tools/build.mjs`), CSP-Prüfung sowie `tools/check-deps.mjs` (walkt bisher nur `src/`, `styles/`) um `shared/` erweitern. Dieselben Dateien importiert der Server relativ (`../../shared/...`).
- **Die Laufzeit-Abhängigkeits-Prüfung bleibt grün:** Die drei Server-Pakete stehen in `server/package.json`, das Wurzel-`package.json` bekommt nur `"workspaces": ["server"]` und weiterhin keine `dependencies`. `tools/check-deps.mjs` (Whitelist `DEV_ALLOW`, prüft das Wurzel-`package.json`) bleibt damit gültig, sollte aber um eine explizite Server-Allowlist (`hono`, `@hono/node-server`, `postgres`) ergänzt werden, damit weitere Server-Abhängigkeiten auffallen. MEDIUM: Wirkung der Workspace-Hoisting-Variante vor Einführung kurz mit `npm install` prüfen.
- Frontend-Bundle: `server/` wird nie ausgeliefert und nie in `dist/` kopiert.
- Eine einzige Engine-Regel `engines.node >=24.7` in beiden `package.json`.

## Was NICHT hinzufügen

| Nicht hinzufügen | Grund | Stattdessen |
|---|---|---|
| ORM (Prisma, Drizzle, Sequelize, Kysely) | Gewicht, Build-/Generierungsschritt, kleine Datenmenge | postgres.js plus handgeschriebenes SQL, Repository-Klasse pro Ressource |
| `pg` (8.23.1) | Funktional gleichwertig, aber ohne Template-Syntax; callback-/Pool-Boilerplate | `postgres` 4.3.0 |
| `argon2` / `@node-rs/argon2` / `bcrypt` | Native Binaries | `node:crypto` `argon2` |
| `jsonwebtoken`, `jose`, JWT-Cookies | Nicht widerrufbar, unnötig bei einem Monolithen | serverseitige Sessions in Postgres |
| `express-session`, `hono-sessions`, Redis | Zusatzdienst/Abhängigkeit ohne Nutzen bei einer Instanz | Sessions-Tabelle |
| `csrf`-/`csurf`-Libraries, CSRF-Tokens | SameSite plus Origin-/Fetch-Metadata-Prüfung reicht bei same-origin JSON-API | eigene Middleware |
| `cors`-Middleware | Frontend und API sind same-origin | Reverse-Proxy bzw. Dev-Proxy |
| Zod / Valibot / Ajv | Siehe Validierung; Logik existiert bereits in `schema.js` | handgeschriebene Parser |
| `hono-rate-limiter`, Redis-Limiter | Single Instance | In-Memory-Map |
| `dotenv`, `nodemon`, `tsx`, `ts-node` | Node hat `--env-file` und `--watch`, kein TS | `node --watch --env-file=.env server/src/index.mjs` |
| `pino`/`winston` | Nicht nötig | `console` mit JSON-Zeilen, ohne personenbezogene Daten |
| Testcontainers, pg-mem, Supertest | Zusatzgewicht | Compose-Test-DB, `app.request()` |
| WebSocket/SSE-Bibliothek | Out of Scope laut PROJECT.md | Polling |
| `helmet` | Hono hat `secure-headers` | `hono/secure-headers` |

## Installation

```bash
# Nur Server-Laufzeit, exakt gepinnt (npm install --save-exact), im Workspace server/
npm install --save-exact --workspace server hono@5.0.5 @hono/node-server@2.1.13 postgres@4.3.0

# Keine neuen Dev-Abhängigkeiten nötig (node:test, Playwright und ESLint sind vorhanden).
# ESLint: globals für Node-Dateien in server/ ergänzen (vorhanden: globals).

# Lokale Datenbank
docker compose up -d postgres postgres-test
node --env-file=.env server/migrate.mjs

# Start (Dev)
node --watch --env-file=.env server/src/index.mjs
```

## Offene Punkte und Flaggen für die Phasenplanung

- **`crypto.argon2` Stabilität:** In der Node-24-Doc ist das Feature seit v24.7.0 gelistet, die Stabilitätsstufe wurde nicht ausgelesen. Vor dem Festschreiben in Phase "Auth" kurz in der Node-26-Doc nachsehen. Fallback `scrypt` (stabil, N=2^17, r=8, p=1) mit gleichem PHC-artigen Format.
- **`@hono/node-server` 2.x:** Major-Wechsel gegenüber der weit verbreiteten 1.x; API-Details (z. B. `getConnInfo`, `serve`-Optionen) beim Setup per Context7 verifizieren.
- **Safari und `Secure`-Cookies auf `http://localhost`:** WebKit-E2E ggf. mit lokalem HTTPS oder ohne `Secure` in Dev.
- **Anhänge in Postgres (`bytea`) vs. Dateisystem:** noch nicht entschieden; betrifft Body-Limits, Backup und DSGVO-Löschung. Gehört in die Phase "Anhänge/Import".
- **Import lokaler Daten auf den Server:** Dedizierter Endpoint mit höherem Body-Limit, Validierung via `join-export`-Migrationen (`export-migrations.js` ins `shared/` heben), IDs bleiben UUIDs.
- **Postgres-Major-Tag:** nicht gegen Docker Hub geprüft.

## Quellen

- `npm view` am 2026-12-24 (HIGH): hono 5.0.5 (dist-tag latest, next = 5.0.0-rc.1, Node `>=22.12`), @hono/node-server 2.1.13 (peer hono `^4 || ^5.0.0-0`), postgres 4.3.0, pg 8.23.1, argon2 0.45.3, @node-rs/argon2 2.2.2, valibot 1.6.0, zod 4.6.7, hono-rate-limiter 0.5.5.
- Hono-Paket 5.0.5 entpackt und geprüft (HIGH): vorhandene Middleware-Exporte; `hono/csrf` prüft nur Form-Content-Types (Quellcode `dist/middleware/csrf/index.js`).
- Node-24-API-Doc `crypto.json` (https://nodejs.org/docs/latest-v24.x/api/crypto.json): `crypto.argon2`/`argon2Sync` "added v24.7.0" (HIGH für Verfügbarkeit). Lokaler Test unter Node 26.1.0: `argon2Sync` funktioniert, ca. 29 ms bei m=19456, t=2, p=1.
- https://endoflife.date/api/nodejs.json: Node 26 LTS ab 2026-10-28, Node 24 LTS EOL 2028-04-30 (MEDIUM, Drittquelle).
- Repo-Stand: `package.json`, `scripts/serve.mjs`, `tools/check-deps.mjs`, `tools/csp.mjs`, `src/data/*`, `test/contract/*`, `.planning/PROJECT.md`, `CLAUDE.md`.
- OWASP-Passwortempfehlung (Argon2id m=19 MiB, t=2, p=1), Cookie-Prefix-Regeln, Safari-Localhost-Verhalten: Trainingswissen (MEDIUM), vor Einsatz gegen OWASP Cheat Sheet Series und MDN prüfen.
