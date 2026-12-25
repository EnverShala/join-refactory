# Phase 10: Authentifizierung und Querschnitt-Schutz - Research

**Researched:** 2026-12-25
**Domain:** Hono-Server-Auth (Sitzungen, Argon2id, CSRF, Rate-Limit) plus Vanilla-Frontend-Anbindung
**Confidence:** MEDIUM-HIGH (Code und Spikes verifiziert; Node-Doku zu `crypto.argon2` nur teilweise lesbar)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Modus aus `config.registration` (`open|code|closed`, Default `code`). `GET /api/auth/config` -> `{ registration }` (nie den Code).
- `POST /api/auth/signup` `{ name, email, password, code? }`: `open` ohne Code; `code` nur mit gültigem `REGISTRATION_CODE` (zeitkonstant über Hash beider Werte, falsch -> 403 `REGISTRATION_CODE_INVALID`); `closed` -> 403 `REGISTRATION_CLOSED`. Erfolg meldet direkt an (neue Sitzung, Cookie) und liefert das Konto.
- E-Mail normalisieren (`trim`, NFC, lowercase) -> `email_norm text UNIQUE`; `23505` -> 409 `EMAIL_TAKEN`. Erkennbarkeit vorhandener E-Mails bewusst akzeptiert und dokumentiert, dafür Rate-Limit. Name/E-Mail-Regeln wie im Frontend (DOM-frei wiederverwenden).
- Token: 32 Zufallsbytes base64url im Cookie; `sessions` nur `sha256(token)` (`token_hash bytea PK`, `user_id`, `created_at`, `last_seen`, `expires_at`, `remember bool`).
- Cookie: Produktion `__Host-join_session` (`Secure`, `Path=/`, kein `Domain`), Dev ohne Präfix/ohne `Secure` (`COOKIE_SECURE`); immer `HttpOnly`, `SameSite=Lax`; Konfiguration an einer Stelle. Ziel-Host `join.enver-shala.de` (Subdomain, kein Basispfad).
- Lebensdauer: 12 h gleitend, `remember` 30 Tage; absolutes Maximum 30 Tage ab Erstellung; `last_seen` höchstens alle ~5 min schreiben.
- Jeder Login/jede Registrierung erzeugt neue Sitzung (vorhandene aus dem Request verwerfen). Logout löscht serverseitig und Cookie; alte Werte -> 401. Abgelaufene Sitzungen beim Start und stündlich löschen.
- `crypto.argon2` (Argon2id) wenn verfügbar (Parameter nach OWASP), sonst `crypto.scrypt` (N=2^17, r=8, p=1, `maxmem` angehoben). Selbstbeschreibender PHC-artiger String.
- Passwort NFKC, 8-128 Zeichen (`PW_MIN`/`PW_MAX` aus `src/app/auth/password.js`), keine Kompositionsregeln.
- Unbekannte E-Mail beim Login: Dummy-Hash, gleiche Antwort `INVALID_CREDENTIALS` 401, gleiche Zeit. Hash-Operationen über kleine Semaphore begrenzen.
- `POST /api/auth/password` `{ oldPassword, newPassword }`: danach alle anderen Sitzungen löschen, aktuelle rotieren.
- Stärke-Hinweis lokal, DOM-freies Modul, kleine selbst gehostete Liste (DE/EN, wenige hundert Einträge), Live-Region, blockiert nicht (Server erzwingt nur Länge).
- Default-deny auf `/api/*`; Allowlist nur `GET /api/health`, `GET /api/auth/config`, `POST /api/auth/signup`, `POST /api/auth/login`. Test iteriert alle Routen und erwartet ohne Cookie 401 `UNAUTHENTICATED`.
- CSRF für alle unsicheren Methoden (auch Login/Signup): `Sec-Fetch-Site` = `same-origin`; fehlt er, muss `Origin` zum Host passen; fehlt beides -> 403 `CSRF`. JSON-Routen verlangen `Content-Type: application/json` (sonst 415). Nicht `hono/csrf` allein.
- Rate-Limit in-memory (Sliding Window) pro IP und pro normalisierter E-Mail für Login und Signup; 429 `RATE_LIMITED` mit `Retry-After`; IPs nur im Speicher; `X-Forwarded-For` nur bei `TRUST_PROXY=true`.
- Einheitliche Fehlerantwort `{ error: { code } }`, keine Stacktraces/SQL; Body-Limit klein (16 KB) für Auth-Routen.
- `GET /api/auth/me`, `PATCH /api/auth/me` (renameCurrent). `DELETE /api/auth/me` erst Phase 13.
- Frontend: `HttpAuthGateway` (implementiert `AuthGateway` plus `changePassword`), Fehler auf `AUTH_CODES` (ergänzt um Rate-Limit, Code ungültig, geschlossen). Servermodus-Erkennung: Seite vom Node-Server und `GET /api/auth/config` antwortet; statischer Betrieb bleibt lokal (E2E grün). Gast bleibt lokal; Boarddaten bleiben in Phase 10 lokal. Signup: Code-Feld nur bei `code`, bei `closed` Hinweis statt Formular, immer Hinweis „Alle Mitglieder sehen dasselbe Board“, Stärke-Hinweis. Einstellungen: „Passwort ändern“ nur im Servermodus. i18n DE/EN, WCAG 2.2 AA.

### Claude's Discretion
Dateiaufteilung unter `server/auth/`, `server/middleware/`, `server/routes/`; Migrationsname (`0005_auth.sql`); konkrete Argon2-/Rate-Limit-Zahlen; Testaufteilung; Umfang der Passwortliste.

### Deferred Ideas (OUT OF SCOPE)
AUTH-14 (Phase 11); `DELETE /api/auth/me`/Kontolöschung (Phase 13); Passwort-Reset/E-Mail-Bestätigung (AUTH-F1), Sitzungsliste (AUTH-F2).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| AUTH-07 | Registrierung je Modus | Signup-Route, Modus-Matrix, Code-Vergleich über SHA-256 + `timingSafeEqual` |
| AUTH-08 | Login, HttpOnly-Cookie, neue Sitzung je Login | `hono/cookie`-Prefix `host`, Session-Store, Rotation |
| AUTH-09 | Logout invalidiert serverseitig | `delete from sessions`, `deleteCookie` |
| AUTH-10 | Argon2id/scrypt, PHC-String, Token nur als Hash | Spike: Parameter und Laufzeiten, Hash-Format |
| AUTH-11 | Gleichheit Login-Antwort/-Zeit, Drosselung | Dummy-Hash, Semaphore, Rate-Limiter-Werte |
| AUTH-12 | CSRF + Default-deny | eigene Middleware (hono/csrf prüft nur Form-Content-Types), Routen-Iterationstest |
| AUTH-13 | Passwort ändern | Transaktion: Hash ersetzen, andere Sitzungen löschen, Rotation |
| AUTH-15 | Stärke-Hinweis lokal | DOM-freies Modul + Liste, Live-Region über `announce` |
</phase_requirements>

## Summary

Der Server-Teil lässt sich vollständig mit dem vorhandenen Stack (Hono 5.0.5, `@hono/node-server` 2.2.0, postgres.js 4.3.0, `node:crypto`) bauen; es sind keine neuen Pakete nötig. `crypto.argon2` ist in `engines >=24.7` schon vorausgesetzt und läuft im lokalen Node 26.1.0 (Spike: 53 ms bei m=19456 KiB/t=2/p=1). Die Hono-Cookie-Helfer erzwingen die `__Host-`-Regeln selbst (werfen bei fehlendem `Secure`/`Path=/`/gesetztem `Domain`), das Prefix kommt aus der Option `prefix: 'host'`. `hono/csrf` schützt nur Form-Content-Types und lässt `application/json` durch, ist also tatsächlich unzureichend; eine eigene Middleware ist nötig.

Die größte Frontend-Frage ist die Brücke zwischen Server-Login und den noch lokalen Seiten: `guard.js` (synchron, Marker in Storage) und `boot-page.js` (`createAuthGateway()` aus `local-gateway.js`) kennen nur die lokale Simulation, und die Boarddaten bleiben bis Phase 11 in der lokalen IndexedDB `join-<accountId>`. Siehe Open Question 1 und Architektur-Muster 5.

**Primary recommendation:** Eine `server/auth/`-Schicht (password, sessions, rate-limit, csrf, routes) mit Migration `0005_auth.sql`; Servermodus im Frontend per einmaligem `GET /api/auth/config`-Probe (404/Netzfehler = statisch); Server-E2E über eine eigene `playwright.server.config.js` auf Port 4174 mit Wegwerf-DB.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Passwort-Hashing, Sitzung, Rate-Limit, CSRF | API / Backend | — | Sicherheitsgrenze, nie im Browser |
| Nutzer/Sitzungen persistieren | Database | — | `users`, `sessions` (Hash only) |
| Cookie-Setzen/Löschen | API / Backend | Browser (speichert) | HttpOnly, JS sieht Token nie |
| Servermodus-Erkennung | Browser | API (`/api/auth/config`) | Statische Auslieferung hat keine API |
| Stärke-Hinweis | Browser (DOM-freies Modul) | — | Rein lokal, blockiert nicht |
| Längenregel Passwort | beide (shared `password.js`) | — | Server erzwingt, Client spiegelt |

## Standard Stack

### Core
| Library | Version | Purpose | Why |
|---------|---------|---------|-----|
| `hono` | 5.0.5 (installiert) | Routing, `hono/cookie`, `bodyLimit` | bereits Server-Stack [VERIFIED: server/node_modules] |
| `@hono/node-server` | 2.2.0 (installiert) | `getRequestListener`, `getConnInfo` | `getConnInfo(c)` liest `c.env.incoming.socket.remoteAddress` [VERIFIED: Quelltext conninfo.mjs] |
| `postgres` | 4.3.0 (installiert) | SQL, `sql.begin` | vorhanden |
| `node:crypto` | Node >=24.7 | `argon2`, `scrypt`, `randomBytes`, `createHash`, `timingSafeEqual` | keine Abhängigkeit |

Keine neuen Pakete: Package Legitimacy Audit entfällt (nichts wird installiert). `tools/check-deps.mjs` erlaubt `hono`, `@hono/node-server`, `postgres`; server-erreichbare Dateien außerhalb `server/` (z. B. `src/app/auth/password.js`) unterliegen derselben Import-Allowlist, also dort nur relative Imports und `node:`.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| eigenes Rate-Limit | `hono-rate-limiter` | neue Abhängigkeit, Projektziel dagegen |
| `hono/csrf` | eigene Middleware | hono/csrf prüft nur `application/x-www-form-urlencoded`, `multipart/form-data`, `text/plain` und verknüpft Sec-Fetch-Site/Origin mit ODER [VERIFIED: Quelltext]; wir brauchen fail-closed |

## Architecture Patterns

### System Architecture Diagram

```
Browser --(JSON, Cookie)--> Node http (main.mjs) --/api/*--> Hono app
                                                      |
   1 secure headers -> 2 error/notFound ({error:{code}}) -> 3 csrf (unsafe methods)
   -> 4 content-type + bodyLimit (16 KB) -> 5 rate-limit (nur signup/login)
   -> 6 session (Cookie -> sha256 -> sessions -> user)  -> 7 default-deny (Allowlist ausgenommen)
   -> Route-Handler (auth) --> PG (users, sessions)  /  hash-Semaphore -> crypto.argon2
Browser --(Seiten)--> scripts/serve.mjs static handler (kein /api -> 404)
```

### Recommended Project Structure
```
server/
  migrations/0005_auth.sql
  auth/password.mjs     # hash/verify/needsRehash, PHC-String, Semaphore, Dummy-Hash
  auth/sessions.mjs     # token, create/lookup/touch/rotate/delete/purgeExpired
  auth/cookie.mjs       # EINE Stelle: Name, Optionen, set/clear/read
  auth/email.mjs        # normEmail (spiegelt src, NFC+lowercase)
  middleware/csrf.mjs  middleware/rate-limit.mjs  middleware/session.mjs  middleware/errors.mjs
  routes/auth.mjs
  test/auth/*.test.mjs  (unit ohne DB) ; *.db.test.mjs (mit Test-DB)
src/app/auth/http-gateway.js, src/app/auth/server-mode.js, src/app/auth/strength.js(+ common-passwords.js)
```

### Pattern 1: Passwort-Hash (Argon2id, PHC-artig)
Spike (Node 26.1.0, diese Maschine) [VERIFIED: Spike]: argon2id m=19456/t=2/p=1 53 ms; m=47104/t=1/p=1 97 ms; m=65536/t=3 273 ms; scrypt N=2^17 r=8 p=1 471 ms (braucht `maxmem` ≥ ~128 MiB·r/8, Default 32 MiB reicht nicht, dort 256 MiB gesetzt).
OWASP: Argon2id Minimum m=19456 (19 MiB), t=2, p=1; gleichwertig m=47104/t=1/p=1; scrypt N=2^17, r=8, p=1 [CITED: cheatsheetseries.owasp.org Password_Storage_Cheat_Sheet].
**Empfehlung:** m=19456, t=2, p=1, 16-Byte-Salt, 32-Byte-Tag; Semaphore max. 2 gleichzeitige Hashes (2×19 MiB), Warteschlange mit Obergrenze, bei Überlauf 503 `BUSY`.
```js
// Format: $argon2id$v=19$m=19456,t=2,p=1$<salt b64>$<hash b64>   |   $scrypt$ln=17,r=8,p=1$<salt>$<hash>
import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const argon2Async = promisify(argon2);
const hash = await argon2Async('argon2id', { message: pw.normalize('NFKC'), nonce: salt, memory: 19456, passes: 2, parallelism: 1, tagLength: 32 });
// verify: Parameter aus dem String parsen, neu ableiten, timingSafeEqual
```
Fallback: `typeof crypto.argon2 !== 'function'` -> scrypt. Verify liest den Algorithmus aus dem String (auch alte scrypt-Hashes bleiben prüfbar), `needsRehash` beim Login bei abweichenden Parametern.
Stabilität/Signatur: `crypto.argon2(algorithm, {message, nonce, parallelism, tagLength, memory, passes, secret?, associatedData?}, cb)` und `argon2Sync`; Added-in-Version **24.7.0** wurde in dieser Sitzung nicht aus der Doku gelesen (Seite zu lang für Fetch) [ASSUMED]. Das `engines >=24.7` in `server/package.json` und der Spike stützen es; Plan: Unit-Test `typeof crypto.argon2 === 'function'` plus Fallback-Test mit injizierter Hash-Funktion.

### Pattern 2: Sitzung
`token = randomBytes(32).toString('base64url')`; `token_hash = createHash('sha256').update(token).digest()`. Lookup: `select ... from sessions s join users u on ... where token_hash = $1 and expires_at > now()`. Gleitend: `expires_at = least(created_at + 30d, now() + ttl)`; `last_seen` nur updaten wenn älter als 5 min. Rotation = neu erzeugen + alte löschen (Login und Passwortwechsel). Purge: `delete from sessions where expires_at <= now()` beim Start und per `setInterval(...).unref()` stündlich, Timer in `shutdown` aufräumen.
Absolutes Maximum im SQL erzwingen (nicht nur im Code): Spalte `absolute_expires_at` oder Prüfung `created_at + interval '30 days' > now()`.

### Pattern 3: Cookie (eine Stelle)
```js
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
const name = config.cookieSecure ? '__Host-join_session' : 'join_session';
setCookie(c, 'join_session', token, { prefix: config.cookieSecure ? 'host' : undefined, httpOnly: true, secure: config.cookieSecure, sameSite: 'Lax', path: '/', maxAge: remember ? 30*86400 : undefined });
```
Hono wirft bei `__Host-` ohne `secure`, ohne `path:'/'` oder mit `domain` [VERIFIED: hono/dist/utils/cookie.js]. Ohne `remember`: Session-Cookie (kein maxAge), serverseitig trotzdem 12 h. `deleteCookie` mit denselben Optionen (prefix, path, secure) aufrufen.
Safari: Secure-Cookies auf `http://localhost` werden von WebKit nicht akzeptiert (Chrome/Firefox behandeln localhost als secure) [ASSUMED]; deshalb Dev ohne `Secure`/Prefix (bereits entschieden), E2E läuft auf `http://127.0.0.1` mit `COOKIE_SECURE=false`. Prod-Cookie-Test nur als Unit-Test auf den Set-Cookie-Header.

### Pattern 4: CSRF-Middleware (fail-closed)
```js
const SAFE = new Set(['GET','HEAD','OPTIONS']);
export const csrf = ({ trustProxy }) => async (c, next) => {
  if (!SAFE.has(c.req.method)) {
    const sfs = c.req.header('sec-fetch-site');
    let ok = false;
    if (sfs !== undefined) ok = sfs === 'same-origin';
    else { const o = c.req.header('origin'); ok = !!o && hostOf(o) === expectedHost(c, trustProxy); }
    if (!ok) return c.json({ error: { code: 'CSRF' } }, 403);
    // danach: Content-Type muss application/json sein (415), außer künftige Upload-Routen (Phase 12)
  }
  await next();
};
```
Wichtig: Wenn `Sec-Fetch-Site` vorhanden ist, entscheidet nur er (nicht ODER mit Origin). `expectedHost` = `Host`-Header (bei `trustProxy` zusätzlich `X-Forwarded-Host`); nicht `new URL(c.req.url).origin` vergleichen, weil hinter TLS-Proxy das Schema `http` ist und `Origin` `https` hat. Reihenfolge: CSRF vor Auth-Prüfung, sonst Auth-Orakel für Cross-Site. Response-Reihenfolge der Codes: 403 CSRF -> 415 -> 413.

### Pattern 5: Frontend-Servermodus und Brücke (siehe Open Question 1)
`server-mode.js`: einmal `fetch('/api/auth/config', {credentials:'same-origin'})` mit 1.5 s Timeout; `res.ok && content-type json && typeof body.registration === 'string'` -> `{server:true, registration}`, sonst statisch. `scripts/serve.mjs` liefert für `/api/...` 404 (nicht in ALLOW) [VERIFIED: ALLOW-Liste], also bleibt die statische E2E-Suite (Port 4173) lokal und unverändert. Ergebnis in `window`-freiem Modul-Cache; ein Fehler/Timeout fällt auf statisch zurück (nie die Seite blockieren). Probe nur auf `login`, `signup`, `settings` ausführen, nicht auf jeder Seite.

### Anti-Patterns
- Token oder Session-ID in localStorage/JS lesbar; Cookie ohne HttpOnly.
- `c.req.url`-Origin als Vergleichsbasis (Proxy).
- Fehlertexte aus `err.message` an Client oder Log (bestehende Regel in `app.mjs`).
- IP in DB/Log; Rate-Limit-Map ohne Obergrenze (Speicher-DoS): LRU/Max-Einträge (z. B. 10 000) und Fenster-Cleanup.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| KDF | eigene Hashes | `crypto.argon2`/`scrypt` | geprüft, OWASP |
| Cookie-Serialisierung | String-Bau | `hono/cookie` | erzwingt `__Host-`-Regeln |
| Body-Limit | manuelles Zählen | `hono/body-limit` (16 KB, `onError` -> `{error:{code:'PAYLOAD_TOO_LARGE'}}` 413) | prüft auch chunked |
| Zeitkonstanter Vergleich | `===` | `timingSafeEqual` auf gleich langen SHA-256-Digests | Längenleck |
| E-Mail-/Name-/Passwortregeln | Server-Dopplung | `isValidPassword`/`PW_MIN`/`PW_MAX` aus `src/app/auth/password.js` (importierbar, nur `crypto.subtle`-Teile ungenutzt) | eine Quelle |

## Rate-Limit (Empfehlung, [ASSUMED] bis User bestätigt)
Sliding Window im Speicher, Schlüssel `login:ip:<ip>`, `login:email:<emailNorm>`, `signup:ip:<ip>`, `signup:email:<emailNorm>`.
- Login: nur **Fehlversuche** zählen; 5 je E-Mail / 15 min, 20 je IP / 15 min. Erfolg setzt den E-Mail-Zähler zurück (nicht den IP-Zähler).
- Signup (zählt jeden Versuch): 5 je IP / Stunde, 3 je E-Mail / Stunde; falscher Code zählt zusätzlich (Code-Raten): 10 Fehlversuche je IP / Stunde.
- Prüfung vor dem teuren Hash (billig zuerst), Antwort 429 `RATE_LIMITED`, `Retry-After` in Sekunden. E-Mail-Limit verhindert Lockout-DoS nur teilweise: ein Angreifer kann ein fremdes Konto 15 min sperren; akzeptieren und dokumentieren (kein permanentes Sperren).
- IP: `getConnInfo(c).remote.address` in `try/catch` (bei `app.request` in Tests existiert `c.env.incoming` nicht, sonst TypeError; Test-Fallback `'unknown'` bzw. Test-Header nur über injizierte `getIp`-Funktion, nicht über einen Produktions-Header). Bei `TRUST_PROXY=true`: letzter Eintrag von `X-Forwarded-For` nach vertrauenswürdigem Proxy (einziger Proxy: rechtester Wert), nie den linken, vom Client fälschbaren Wert. Injizierbare Uhr für Tests.

## Datenmodell (`0005_auth.sql`)
`users(id uuid pk default gen_random_uuid(), name text not null check(char_length(name) between 1 and 60), email text not null, email_norm text not null unique, password_hash text not null, contact_id uuid null, created_at timestamptz default now())`; `sessions(token_hash bytea primary key, user_id uuid not null references users on delete cascade, created_at, last_seen, expires_at, remember boolean not null)`; Index `sessions(user_id)`, `sessions(expires_at)`. `contact_id` (Phase 13) jetzt als nullable ohne FK anlegen oder weglassen; vorhandene `contacts`-Tabelle vor FK prüfen (0002). Checksummen-Sperre: 0005 neu, 0001-0004 nicht anfassen. Name-Länge gleich wie Frontend (60, Codepoints: `char_length` zählt Zeichen, JS `[...s].length` Codepoints, bei NFC-Normalisierung konsistent genug).

## Fehlerformat-Migration
`app.mjs` liefert heute `{ error: 'db_unavailable' }`, `{ error: 'not_found' }`, `{ error: 'internal' }` als Strings und `server/test/app.test.mjs` prüft sie. Auf `{ error: { code } }` umstellen und die Tests im selben Plan anpassen (`DB_UNAVAILABLE`, `NOT_FOUND`, `INTERNAL`); Phase-11-Routen erben das Format.

## Common Pitfalls
1. **Dummy-Hash-Zeit:** Dummy muss mit denselben Parametern wie echte Hashes erzeugt werden (beim Start einmal ableiten), sonst Zeitleck nach Parameteränderung. Auch bei `!isValidPassword` (zu kurz) trotzdem Dummy-Verify ausführen, wie `local-gateway.js` es für lange Passwörter tut (Obergrenze 128 verhindert DoS).
2. **Signup-Enumeration vs. Timing:** `EMAIL_TAKEN` ist akzeptiert; trotzdem Hash vor Insert rechnen? Nein: erst Insert-Versuch (`23505`), dann Hash spart nichts. Empfehlung: Hash zuerst (gleiche Zeit für gültig/doppelt), Insert danach.
3. **Passwortwechsel-Race:** in einer Transaktion `update users`, `delete from sessions where user_id=$1 and token_hash<>$current`, neue Sitzung einfügen, alte löschen.
4. **Cookie-Löschen mit falschem Prefix** bleibt im Browser stehen. Für `deleteCookie` identische Optionen verwenden.
5. **`Content-Type`-Prüfung:** Header kann `application/json; charset=utf-8` sein; mit Regex `^application\/json(\s*;|$)` prüfen. `c.req.json()` wirft bei kaputtem JSON: 400 `INVALID_JSON`, nie 500.
6. **Default-deny als Middleware nach Routenregistrierung:** `app.use('/api/*', ...)` muss VOR den Routen stehen; Allowlist nach `method + path` (exakt, `c.req.path`), nie per Präfix. Auch unbekannte `/api/*`-Pfade ohne Cookie: 401 statt 404 (kein Routen-Orakel); `notFound` greift nur eingeloggt.
7. **Routen-Iterationstest:** `app.routes` enthält Middleware-Einträge mit `method: 'ALL'`; nur konkrete Methoden prüfen, Pfadparameter (`:id`) mit Dummy ersetzen. Der Test soll auch scheitern, wenn eine Route weder in Allowlist noch 401 ist.
8. **Gast-Marker:** `guard.js` und `session.js` akzeptieren nur `^[a-z0-9-]{1,64}$`; UUID passt.
9. **Postgres 23505:** über `err.code` und `constraint_name` (`users_email_norm_key`) unterscheiden, nicht Text parsen; `pg-errors.mjs` prüfen und wiederverwenden.
10. **E2E-Flakiness:** Rate-Limit schlägt in Server-E2E zu (alle Tests von 127.0.0.1). Limits per Konfiguration/Injektion in der E2E-Serverstart-Datei anheben, Rate-Limit selbst in einem eigenen Test mit niedrigem Limit prüfen.

## Server-E2E-Einbindung (Playwright)
`playwright.config.js` hat genau einen `webServer` (Port 4173, `node scripts/serve.mjs`) und `testDir: 'test/e2e'`. Playwright startet **alle** `webServer`-Einträge unabhängig vom Projekt, ein zweiter Eintrag würde jeden `test:e2e`-Lauf (und `perf`) mit Docker-DB belasten. Empfehlung: eigene `playwright.server.config.js` mit `testDir: 'test/e2e-server'`, `webServer: { command: 'node tools/e2e-server.mjs', url: 'http://127.0.0.1:4174/api/health', env }`, ein Projekt `edge`, `workers: 1`. `tools/e2e-server.mjs`: Wegwerf-DB über Helfer aus `server/test/helpers/test-db.mjs` (Namen `join_<8hex>_test`, Port 55433, Loopback-Prüfung wiederverwenden), `runMigrations`, `createApp` + `createCombinedServer` auf 4174, `REGISTRATION=code` mit festem Test-Code, `COOKIE_SECURE=false`; beim Beenden DB löschen. Skript `npm run test:e2e:server`, nicht in `test:fast`/`test` einhängen (braucht Docker), eigener Eintrag in `test:server:full`-Dokumentation. `check-deps` prüft nur Imports (`tools/` nur `node:`/relativ). [VERIFIED: playwright.config.js, run-server-tests.mjs]

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | alles | ✓ | 26.1.0 (engines >=24.7) | — |
| `crypto.argon2` | AUTH-10 | ✓ | Spike erfolgreich | scrypt |
| server/node_modules | Tests | ✓ | hono 5.0.5, node-server 2.2.0, postgres 4.3.0 | — |
| Docker-Postgres (db-test 55433, dev 55432) | DB-Tests, Server-E2E | laut Auftrag läuft | — | DB-Tests werden übersprungen (`REQUIRE_DB=1` erzwingt) |
| Edge (Playwright-Channel) | E2E | in bestehender Config genutzt | — | `ALL_BROWSERS=1` |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (Server und Unit), Playwright 1.66.1 (E2E) |
| Config file | `server/package.json`-Skript, `tools/run-server-tests.mjs`, `playwright.config.js`, neu `playwright.server.config.js` |
| Quick run command | `npm run test:server` |
| Full suite command | `npm run db:test:up && npm run test:server:full && npm run test:unit && npm run test:e2e && npx playwright test -c playwright.server.config.js` |

### Phase Requirements -> Test Map (je Erfolgskriterium)
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| AUTH-07 | Signup je Modus (open/code/closed, Code falsch 403, doppelte E-Mail 409) | DB-Integration über `app.request` | `cd server && node --test test/auth/signup.db.test.mjs` | ❌ Wave 0 |
| AUTH-08/09 | Login setzt Cookie-Flags, neue Sitzung je Login, Logout -> altes Cookie 401, Prod-Cookie `__Host-` | Integration + Unit auf Set-Cookie | `cd server && node --test test/auth/session.db.test.mjs test/auth/cookie.test.mjs` | ❌ Wave 0 |
| AUTH-10 | PHC-Format, Argon2id/scrypt-Fallback, Verify, Token nur als Hash in DB (`select` prüft kein Klartext) | Unit + DB | `cd server && node --test test/auth/password.test.mjs` | ❌ Wave 0 |
| AUTH-11 | gleiche Antwort für unbekannte E-Mail/falsches Passwort, Dummy-Verify ausgeführt (Aufrufzähler statt Zeitmessung), 429 + `Retry-After` mit injizierter Uhr | Unit/Integration | `cd server && node --test test/auth/rate-limit.test.mjs test/auth/login.db.test.mjs` | ❌ Wave 0 |
| AUTH-12 | Routen-Iterationstest (401 ohne Cookie), CSRF-Matrix (Sec-Fetch-Site, Origin, fehlend, cross-site), 415, 413 | Integration | `cd server && node --test test/auth/default-deny.test.mjs test/auth/csrf.test.mjs` | ❌ Wave 0 |
| AUTH-13 | Passwort ändern: falsches Altpasswort 403, andere Sitzungen weg, aktuelle rotiert | DB-Integration | `cd server && node --test test/auth/password-change.db.test.mjs` | ❌ Wave 0 |
| AUTH-15 | Stärke-Modul (Mindestlänge, Liste, DE/EN), i18n-Schlüsselparität DE/EN | node:test | `npm run test:unit` | ❌ Wave 0 (`test/unit/strength.test.mjs`) |
| Frontend | Servermodus-Erkennung statisch vs. Server, Signup-Maske je Modus, Passwort ändern, axe | Playwright | statisch: `npm run test:e2e` (unverändert grün); Server: `npx playwright test -c playwright.server.config.js` | ❌ Wave 0 |

### Sampling Rate
- Per Task: `npm run test:server` (ohne DB übersprungene Tests beachten) und betroffener Einzeltest.
- Per Welle: `npm run test:fast` plus `REQUIRE_DB=1`-Lauf der Auth-Tests.
- Phase-Gate: Vollsuite inklusive Server-E2E grün vor `/gsd:verify-work`.

### Wave 0 Gaps
- [ ] `server/test/auth/*` (siehe Tabelle), Helfer `server/test/helpers/auth.mjs` (App mit Test-DB, `signup`-Hilfsfunktion, same-origin-Header `Sec-Fetch-Site: same-origin`, injizierbare Uhr/IP)
- [ ] `test/unit/strength.test.mjs`, `test/unit/http-gateway.test.mjs` (fetch gemockt)
- [ ] `playwright.server.config.js`, `tools/e2e-server.mjs`, `test/e2e-server/*.spec.js`
- [ ] Keine Framework-Installation nötig

## Security Domain

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | ja | Argon2id, Dummy-Verify, Rate-Limit, Längenregel 8-128, Common-Password-Hinweis |
| V3 Session Management | ja | 256-Bit-Token, nur Hash in DB, HttpOnly/SameSite=Lax/Secure/`__Host-`, Rotation bei Login/Passwortwechsel, absolutes + gleitendes Timeout |
| V4 Access Control | ja | Default-deny, Routen-Iterationstest |
| V5 Input Validation | ja | JSON-Schema-artige Handprüfung, Body-Limit, Content-Type-Pflicht |
| V6 Cryptography | ja | `node:crypto` only, `timingSafeEqual`, keine eigene Krypto |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| CSRF auf JSON-Routen | Tampering | Sec-Fetch-Site/Origin fail-closed, SameSite=Lax, 415 |
| Credential Stuffing / Brute Force | Spoofing | Rate-Limit je IP und E-Mail, Argon2id |
| Session Fixation | Spoofing | neue Sitzung bei jedem Login, Cookie aus Request verwerfen |
| User-Enumeration | Info Disclosure | einheitliche Login-Antwort/-Zeit; Signup-Enumeration akzeptiert und dokumentiert (Rate-Limit) |
| Timing am Registrierungscode | Info Disclosure | SHA-256 beider Seiten + `timingSafeEqual` |
| DoS über Hash-Last | DoS | Semaphore, Queue-Grenze, Passwortlänge ≤128, Body-Limit |
| Log-/Fehlerleck | Info Disclosure | `{error:{code}}`, keine `err.message`, IPs nie persistiert |
| `X-Forwarded-For`-Spoofing | Spoofing | nur bei `TRUST_PROXY=true`, rechtester Wert |

## Code Examples (Frontend-Gateway)
```js
// src/app/auth/http-gateway.js: Fehlerabbildung
const MAP = { EMAIL_TAKEN: 'EMAIL_TAKEN', INVALID_CREDENTIALS: 'INVALID_CREDENTIALS', RATE_LIMITED: 'RATE_LIMITED',
  REGISTRATION_CODE_INVALID: 'REGISTRATION_CODE_INVALID', REGISTRATION_CLOSED: 'REGISTRATION_CLOSED', INVALID_INPUT: 'INVALID_INPUT' };
async function call(method, path, body) {
  const res = await fetch(path, { method, credentials: 'same-origin', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AuthError(MAP[data?.error?.code] ?? 'STORAGE', { cause: res.status });
  return data;
}
```
`fetch` setzt `Sec-Fetch-Site: same-origin` automatisch (Browser, nicht manipulierbar). Neue i18n-Schlüssel (DE/EN, gleiche Menge): `error.rateLimited` (mit Wartezeit), `error.registrationCode`, `auth.registration.closed`, `auth.signup.sharedBoard`, `auth.code.label/hint`, `auth.strength.*`, `settings.password.*`. Rate-Limit-Meldung per `announce`/`role=alert`; Fehler am Code-Feld mit `aria-describedby`.

## Open Questions (RESOLVED)

1. **Brücke Server-Login -> lokale Seiten (Planner-Entscheidung nötig)**
   - Bekannt: `guard.js` prüft synchron `join.session`-Marker; `boot-page.js` ruft `createAuthGateway()` (lokal) und `renderShell(account, gateway)`; `account.id` wählt die lokale IndexedDB `join-<id>`; lokal erzeugt `signUp` Default-Spalten und Self-Kontakt.
   - Unklar: wie der Servermodus-Login diese Kette bedient, ohne Datenmodus zu wechseln.
   - Empfehlung: Neue Fassade `createAuthGateway()` in `boot-page.js`: im Servermodus ein `ServerAuthGateway`, das `logIn/signUp` per HTTP macht, danach `writeSession({accountId: user.id})` (UUID passt zur ID-Regex) und beim ersten Mal die lokale Repo-DB wie `LocalAuthGateway.signUp` seedet (Spalten, Self-Kontakt; Funktionen aus `local-gateway.js` extrahieren); `currentAccount()` = Marker gast -> lokal, sonst `GET /api/auth/me` (bei 401 Marker löschen -> Login); `logOut()` = `POST /api/auth/logout` + `clearSession`; `logInGuest` lokal. Phase 11 entfernt den lokalen Seed. Alternative (kleiner, aber unehrlich): Servermodus nur für Login/Signup/Settings-Passwort, übrige Seiten weiter nur lokal marker-basiert; dann überlebt ein abgelaufenes Server-Cookie in der Phase unbemerkt. Empfehlung bleibt die Fassade.
2. **Rate-Limit-Werte** sind Empfehlungen [ASSUMED]; User kann in Discuss/Plan-Check anpassen.
3. **`crypto.argon2` Stabilitätsstufe** in Node 24 LTS nicht aus Doku gelesen; falls "experimental", stört es nicht (Fallback vorhanden), aber Warnung auf stderr prüfen (Spike zeigte keine).
4. **`users.contact_id`** jetzt oder in Phase 13 anlegen (siehe Datenmodell).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `crypto.argon2` seit Node 24.7.0 (Stabilität nicht gelesen) | Pattern 1 | Fallback scrypt greift; niedrig |
| A2 | Safari akzeptiert `Secure` nicht auf `http://localhost` | Pattern 3 | Dev-Cookie-Entscheidung ohnehin ohne Secure; niedrig |
| A3 | Rate-Limit-Zahlen (5/15 min E-Mail, 20/15 min IP, Signup 5/h IP) | Rate-Limit | UX/Sicherheit-Abwägung; User bestätigen |
| A4 | Rechtester `X-Forwarded-For`-Wert bei genau einem Proxy | Rate-Limit | falsche IP-Zuordnung hinter anderem Proxy-Setup |
| A5 | `getRequestListener` übergibt `{incoming,outgoing}` als `c.env` | Rate-Limit | `getConnInfo` wirft; per try/catch + E2E-Test über echten Server abgesichert |

## Sources

### Primary (HIGH)
- Quelltext `server/node_modules/hono` 5.0.5 (`middleware/csrf`, `utils/cookie.js`, `helper/cookie`) und `@hono/node-server` 2.2.0 (`conninfo.mjs`)
- Repo: `server/app.mjs`, `main.mjs`, `config.mjs`, `test/helpers/test-db.mjs`, `scripts/serve.mjs`, `src/app/auth/*`, `src/app/boot-page.js`, `src/pages/login.js|signup.js|settings.js`, `src/boot/guard.js`, `playwright.config.js`, `tools/check-deps.mjs`, `tools/run-server-tests.mjs`
- Spike (lokal, nichts committet): argon2/scrypt-Laufzeiten

### Secondary (MEDIUM)
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- Node v24 crypto-Doku (nur Existenz von `argon2`/`argon2Sync` bestätigt): https://nodejs.org/docs/latest-v24.x/api/crypto.html

## Metadata

**Confidence breakdown:** Standard Stack HIGH (installiert, gelesen); Architektur MEDIUM-HIGH; Rate-Limit-Werte LOW-MEDIUM (Empfehlung); Pitfalls MEDIUM.
**Research date:** 2026-12-25 **Valid until:** 2027-01-25
