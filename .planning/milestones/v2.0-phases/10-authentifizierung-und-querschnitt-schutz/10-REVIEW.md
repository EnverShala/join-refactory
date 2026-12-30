---
phase: 10-authentifizierung-und-querschnitt-schutz
reviewed: 2026-12-27T10:00:00Z
depth: standard
files_reviewed: 25
files_reviewed_list:
  - server/auth/cookie.mjs
  - server/middleware/rate-limit.mjs
  - server/middleware/session.mjs
  - server/routes/auth.mjs
  - server/test/auth/cookie.test.mjs
  - server/test/auth/health-session.test.mjs
  - server/test/auth/rate-limit.test.mjs
  - server/test/auth/rate-limit-concurrency.test.mjs
  - settings.html
  - src/app/auth/gateway.js
  - src/app/auth/http-gateway.js
  - src/app/auth/server-mode.js
  - src/app/auth/session.js
  - src/app/boot-page.js
  - src/app/shell.js
  - src/i18n/de.js
  - src/i18n/en.js
  - src/pages/login.js
  - src/pages/password-toggle.js
  - src/pages/settings.js
  - src/pages/signup.js
  - test/e2e-server/auth-server.spec.js
  - test/unit/auth-session.test.mjs
  - test/unit/budget.test.mjs
  - test/unit/http-gateway.test.mjs
findings:
  critical: 0
  warning: 5
  info: 4
  total: 9
status: issues_found
---

# Phase 10: Code Review Report (Re-Review nach Gap-Closure 10-07 bis 10-13)

**Reviewed:** 2026-12-27T10:00:00Z
**Depth:** standard
**Files Reviewed:** 25
**Status:** issues_found

## Summary

Geprüft wurden die Änderungen seit `5243230` an Rate-Limiter, Auth-Routen, Session-Middleware, Cookie, HTTP-Gateway, Servermodus-Probe, Session-Marker, Boot, Shell und den Auth-Seiten, dazu die neuen Tests.

Alle drei Blocker der Vorversion sind behoben. Die Reservierung vor der Ableitung ist synchron und atomar, `release()` ist idempotent und an die Array-Identität gebunden, und die Parallelitätstests decken die Fälle ab. Logout mit ungültiger Sitzung funktioniert, und das Löschen von Server-Konten ist in der UI und im Gateway gesperrt. Neue Blocker gibt es keine.

Offen bleiben fünf Warnungen. Zwei davon sind neu durch die Fixes entstanden: `HEAD /api/health` liefert 401, und die "nie verdrängen, wenn alle am Limit"-Regel macht den Bucket für billige Code-Fehlversuche zu einem DoS-Hebel gegen die Registrierung. Die übrigen drei sind Restfälle von WR-04 (Probe-Klassifikation) und eine uneinheitliche Freigabe der Reservierungen beim Signup.

### Status der früheren Findings

| ID (alt) | Thema | Status |
|---|---|---|
| CR-01 | Rate-Limit-TOCTOU Login/Passwort | **behoben** (`reserve()` vor der Ableitung, Tests mit 40 parallelen Requests) |
| CR-02 | Abmelden hängt bei ungültiger Sitzung | **behoben** (UNAUTHENTICATED gilt als Erfolg, `shell.js` fängt ab, E2E-Test) |
| CR-03 | Konto löschen im Servermodus | **behoben** (Zeile ausgeblendet, `deleteAccount` wirft für Server-Marker). Kleiner Rest in IN-02 |
| WR-01 | Remember-Cookie fest 30 Tage | **behoben** |
| WR-02 | IPv6 / Key-Flut | **behoben** (/64, Buckets je Limit-Art, schwächster Eintrag weicht). Neuer Nebeneffekt siehe WR-02 unten |
| WR-03 | Unbekannte Codes werden zu STORAGE | **behoben** (`NETWORK`, `SERVER`, `UNAUTHENTICATED`) |
| WR-04 | Probe-Ausfall meldet ab | **weitgehend behoben** (`mode: 'server'`, `transient`). Restfälle siehe WR-03 und WR-04 unten |
| WR-05 | Globaler Hasher-Semaphor-DoS | **behoben** (In-flight je IP/64, BUSY zählt gegen die IP) |
| WR-06 | Health mit Cookie 500 statt 503 | **behoben** für GET. HEAD siehe WR-01 unten |
| IN-03 | Pluralform Rate-Limit | **behoben** |
| IN-04 | BUSY als "nicht erreichbar" | **behoben** (`auth.error.busy`) |
| IN-05 | Mindestlänge fest 8 | **behoben** (`PW_MIN`, `pwLen`) |
| IN-06 | Unnötige Probe im statischen Betrieb | **behoben** (Probe nur mit Server-Marker oder ohne Marker auf login/signup/settings) |
| IN-01, IN-02 | `deleteOtherSessions`, `app.deps` | nicht im Scope dieses Re-Reviews (Dateien nicht geändert) |

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: `HEAD /api/health` antwortet 401 UNAUTHENTICATED

**File:** `server/middleware/session.mjs:4-12, 35-40`, Test `server/test/auth/health-session.test.mjs:24-30`
**Issue:** Mit dem WR-06-Fix überspringt die Session-Middleware ausdrücklich `GET` und `HEAD` auf `/api/health`. `createDefaultDeny` prüft danach aber `` `${c.req.method} ${c.req.path}` `` gegen `PUBLIC_ROUTES`, und dort steht nur `'GET /api/health'`. Hono leitet HEAD zwar auf den GET-Handler, `c.req.method` liefert aber weiterhin `'HEAD'` (`hono/dist/request.js:93`). Nachgeprüft mit `createApp(...).request('/api/health', { method: 'HEAD' })`: GET liefert 200, HEAD liefert 401. Uptime-Monitore und Load-Balancer, die per HEAD prüfen, melden den Dienst als gestört. Der neue Test für HEAD prüft nur `store.calls === 0` und nicht den Status, deshalb fällt der Fehler nicht auf.
**Fix:**
```js
export const PUBLIC_ROUTES = Object.freeze([
  'GET /api/health',
  'HEAD /api/health',
  // ...
]);
```
Alternativ in `createDefaultDeny` HEAD wie GET behandeln (`const m = c.req.method === 'HEAD' ? 'GET' : c.req.method`). Im Test zusätzlich `assert.equal(res.status, 200)` für HEAD prüfen.

### WR-02: Voller `signup-code:ip`-Bucket sperrt die Registrierung für alle neuen IPs

**File:** `server/middleware/rate-limit.mjs:62-77`, `server/routes/auth.mjs:44-50`
**Issue:** `makeRoom` lehnt neue Schlüssel ab, sobald der Bucket `maxKeys` (10 000) Einträge hat und auch der schwächste am Limit ist. Für `login:email` ist das unkritisch, weil jeder Treffer eine Hash-Ableitung kostet. Ein falscher Registrierungscode kostet dagegen nur `timingSafeEqual` und wird ohne Ableitung abgewiesen. Ein Angreifer mit einem IPv6-/48 hat 65 536 verschiedene /64-Schlüssel. Er braucht 10 000 × 10 = 100 000 billige Requests pro Stunde (die In-flight-Grenze von 4 je /64 bremst das kaum). Danach ist der Bucket voll mit Einträgen am Limit. Jede neue IP bekommt beim Signup im Code-Modus `429 RATE_LIMITED` mit bis zu 3600 s Retry-After, auch mit gültigem Code. Der Kommentar in Zeile 59-60 beschreibt nur den Schutz gegen schwache Fluten. Den Fall "starke Flut" deckt er nicht ab.
**Fix:** Für IP-Buckets bei vollem Bucket den ältesten oder schwächsten Eintrag immer verdrängen (Verfügbarkeit vor Strenge). Die Ablehnung neuer Schlüssel nur für E-Mail-Buckets behalten, wo jeder Treffer teuer ist. Beispiel: `makeRoom(map, limit, windowMs, { rejectWhenFull })`, wobei `rejectWhenFull` nur für `*:email` gesetzt wird. Zusätzlich einen Test ergänzen, der den Code-Bucket mit `maxKeys: 3` füllt und prüft, dass eine neue IP mit gültigem Code durchkommt.

### WR-03: Probe-Antworten mit 4xx oder Nicht-JSON melden Server-Nutzer weiterhin ab

**File:** `src/app/auth/server-mode.js:31-35`, `src/app/boot-page.js:52-53`
**Issue:** Als vorübergehend gelten nur Netzwerkfehler, Timeout und `status >= 500`. Jeder andere Nicht-OK-Status (z. B. `429` von einem Reverse-Proxy-Limit, `401/403` von vorgeschalteter Basic-Auth, `408`) und jede 200-Antwort ohne JSON (Wartungsseite eines Proxys) ergeben `{ server: false }` ohne `transient`. Für einen Nutzer mit `mode: 'server'` fällt `createAuthGateway` dann auf das lokale Gateway zurück. Dessen `currentAccount()` findet die Server-UUID nicht in der Registry und löscht den Marker, also genau das Verhalten, das WR-04 verhindern sollte.
**Fix:** Mit Server-Marker nur ein eindeutiges "kein Server" als statischen Betrieb werten:
```js
// server-mode.js
if (!res.ok || !isJson) {
  res.body?.cancel().catch(() => {});
  return res.status === 404 ? { server: false } : { server: false, transient: true };
}
```
Alternativ in `boot-page.js` bei `marker?.mode === 'server' && !serverMode.server` immer `AuthError(NETWORK)` werfen. Der Marker wird dann nur durch Logout oder `401` von `/api/auth/me` gelöscht.

### WR-04: Probe-Ausfall ohne Marker auf /login und /signup schaltet still in die lokale Simulation

**File:** `src/app/boot-page.js:50-53`
**Issue:** Ohne Marker bleibt `transient` unbeachtet. Scheitert die Probe auf `/signup` oder `/login` (Timeout 1500 ms beim Kaltstart, kurzer Netzausfall), lädt die Seite das lokale Gateway. Ein neuer Nutzer legt dann ein Konto nur in der lokalen IndexedDB an und landet auf dem Dashboard, obwohl der Server existiert. Seine Daten sind nicht auf dem Server, und beim nächsten Seitenaufruf ist nicht erkennbar, dass er nie ein Server-Konto hatte. Auf `/login` bekommt ein echter Server-Nutzer "E-Mail oder Passwort falsch", weil gegen die lokale Registry geprüft wird. Das ist irreführend und kann zu unnötigen Wiederholungen und zum Erreichen des Limits führen.
**Fix:** Auf `SERVER_PROBE_PATHS` bei `serverMode.transient` ebenfalls `AuthError(NETWORK)` werfen (Boot-Fehler mit `auth.error.network`), statt lokal weiterzumachen:
```js
if (serverMode.transient && (marker?.mode === 'server' || (!marker && SERVER_PROBE_PATHS.includes(path)))) {
  throw new AuthError(AUTH_CODES.NETWORK);
}
```
Wenn das zusammen mit WR-03 umgesetzt wird, muss ein reiner statischer Betrieb eindeutig an `404` erkennbar sein. Das ist bei `serve.mjs` und typischem Static Hosting der Fall.

### WR-05: Signup gibt Reservierungen bei BUSY und Serverfehler nicht frei

**File:** `server/routes/auth.mjs:63-79`
**Issue:** Beim Login nimmt `failed(..., { onError: [ipRes, mailRes] })` die Reservierungen bei Serverfehlern zurück, und bei BUSY wird die E-Mail frei. Beim Signup steht `failed(c, err, {})`: Weder BUSY (Hasher-Warteschlange voll) noch ein DB-Fehler (z. B. Verbindungsabbruch beim `insert`) geben etwas frei. Das Limit `signupEmail` erlaubt nur 3 Versuche pro Stunde. Ein legitimer Nutzer, der zweimal BUSY oder 500 bekommt, ist nach einem dritten Fehlschlag eine Stunde für diese E-Mail gesperrt, ohne dass je eine Registrierung angenommen wurde. Der Kommentar in Zeile 55 ("jede angenommene Registrierung zählt") trifft damit nicht zu.
**Fix:**
```js
} catch (err) {
  return failed(c, err, { onBusy: [mailRes], onError: [ipRes, mailRes] });
}
```
(`EMAIL_TAKEN` zählt weiterhin, weil das ein regulärer Rückgabepfad ist.) Dazu einen Test analog zu "DB-Fehler gibt Reservierungen und In-flight-Platz wieder frei" für `/api/auth/signup` ergänzen.

## Info

### IN-01: `check()` und `hit()` werden im Produktivcode nicht mehr verwendet

**File:** `server/middleware/rate-limit.mjs:91-100`
**Issue:** Alle Routen nutzen nur noch `reserve()` und `acquire()`. `check` und `hit` werden nur noch in Tests aufgerufen und erweitern die Angriffsfläche für künftige Fehlnutzung, z. B. ein Rückfall auf das TOCTOU-Muster "check, dann hit".
**Fix:** Entfernen und die Tests auf `reserve()` umstellen, oder als `@internal`/nur für Tests kennzeichnen.

### IN-02: "Konto löschen" ist kurz sichtbar und bleibt bei Importfehler sichtbar

**File:** `src/pages/settings.js:16-38`, `settings.html:118`
**Issue:** Die Zeile wird erst nach `await import('./settings-password.js')` ausgeblendet, also nachdem `data-guard` entfernt wurde. Bis dahin ist sie sichtbar und fokussierbar (ohne Funktion, weil `initDataSettings` noch nicht läuft). Schlägt der dynamische Import fehl, bricht `init` ab, und die Zeile bleibt dauerhaft als tote Schaltfläche stehen. Das Gateway wirft zwar zur Absicherung `SERVER`, die UI ist aber inkonsistent.
**Fix:** Die Zeile im HTML standardmäßig mit `hidden` ausliefern und nur für lokale Konten bzw. Gäste einblenden (umgekehrte Logik), oder das Ausblenden vor das `await import` ziehen.

### IN-03: Parameter `plural` in `initStrengthHint` verdeckt den neuen Import

**File:** `src/pages/password-toggle.js:2, 28-37`
**Issue:** `plural` wird jetzt aus `i18n.js` importiert (für `rateLimitedText`), `initStrengthHint` erhält aber weiterhin einen gleichnamigen Parameter. Das funktioniert, ist aber verwirrend und doppelt verdrahtet.
**Fix:** Den Parameter entfernen und den Import nutzen, oder den Parameter umbenennen.

### IN-04: Falsches altes Passwort beim Passwortwechsel verbraucht das Login-Kontingent der E-Mail

**File:** `server/routes/auth.mjs:146-153`
**Issue:** Beide Routen teilen sich `login:email:*`. Fünf Tippfehler im Feld "Aktuelles Passwort" sperren den Login dieser E-Mail für 15 Minuten auf allen Geräten. Das ist gewollt (Kommentar Zeile 146), sollte aber in der UI des Passwortwechsels erkennbar sein, z. B. durch einen Hinweis in der 429-Meldung, dass auch die Anmeldung betroffen ist.
**Fix:** Entweder eigenen Key `password-change:user:<id>` mit eigenem Limit verwenden oder die Wirkung im Text der Passwortseite dokumentieren.

---

_Reviewed: 2026-12-27T10:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
