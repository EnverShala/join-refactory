---
phase: 10-authentifizierung-und-querschnitt-schutz
reviewed: 2026-12-26T11:15:07Z
depth: standard
files_reviewed: 47
files_reviewed_list:
  - server/app.mjs
  - server/auth/cookie.mjs
  - server/auth/email.mjs
  - server/auth/password.mjs
  - server/auth/sessions.mjs
  - server/main.mjs
  - server/middleware/csrf.mjs
  - server/middleware/errors.mjs
  - server/middleware/rate-limit.mjs
  - server/middleware/session.mjs
  - server/migrations/0005_auth.sql
  - server/routes/auth.mjs
  - server/test/app.test.mjs
  - server/test/auth/cookie.test.mjs
  - server/test/auth/csrf.test.mjs
  - server/test/auth/default-deny.test.mjs
  - server/test/auth/login.db.test.mjs
  - server/test/auth/password.test.mjs
  - server/test/auth/password-change.db.test.mjs
  - server/test/auth/rate-limit.test.mjs
  - server/test/auth/sessions.db.test.mjs
  - server/test/auth/signup.db.test.mjs
  - server/test/helpers/auth.mjs
  - server/test/serve-combined.test.mjs
  - src/app/auth/common-passwords.js
  - src/app/auth/gateway.js
  - src/app/auth/http-gateway.js
  - src/app/auth/local-gateway.js
  - src/app/auth/server-mode.js
  - src/app/auth/strength.js
  - src/app/boot-page.js
  - src/i18n/de.js
  - src/i18n/en.js
  - src/pages/login.js
  - src/pages/password-toggle.js
  - src/pages/settings.js
  - src/pages/settings-password.js
  - src/pages/signup.js
  - signup.html
  - login.html
  - settings.html
  - styles/90-utilities.css
  - test/e2e-server/auth-server.spec.js
  - test/unit/budget.test.mjs
  - test/unit/http-gateway.test.mjs
  - test/unit/strength.test.mjs
  - tools/e2e-server.mjs
  - tools/e2e-teardown.mjs
findings:
  critical: 3
  warning: 6
  info: 6
  total: 15
status: issues_found
---

# Phase 10: Code Review Report

**Reviewed:** 2026-12-26T11:15:07Z
**Depth:** standard
**Files Reviewed:** 47
**Status:** issues_found

## Summary

Geprüft wurden die Server-Authentifizierung (Hono-App, Sitzungen, Argon2id/scrypt-Hasher, CSRF, Rate-Limit, Default-deny, Migration 0005), das HTTP-Gateway im Frontend samt Servermodus-Erkennung sowie die Seiten Login, Signup und Einstellungen/Passwort.

Die Grundbausteine sind solide: Token-Hash in der DB, `__Host-`-Präfix bei Secure, Session-Rotation, Dummy-Ableitung gegen Timing, CSRF fail-closed, Parameter-Obergrenzen beim Parsen gespeicherter Hashes. Drei Punkte sind aber nicht auslieferbar:

1. Das Rate-Limit für Login und Passwortwechsel lässt sich durch parallele Requests umgehen (TOCTOU), weil ein Treffer erst nach der teuren Ableitung gezählt wird.
2. Abmelden scheitert genau in dem Fall, den der Passwortwechsel auslöst (Sitzung serverseitig gelöscht): Der Server antwortet mit 401, das Gateway wirft, und `shell.js` leitet nie auf `/login` weiter.
3. "Konto löschen" löscht im Servermodus nur lokale Board-Daten und meldet trotzdem "Dein Konto wurde gelöscht". Nutzerzeile, Passwort-Hash und Sitzungen bleiben auf dem Server (DSGVO Art. 17, irreführende UI).

## Critical Issues

### CR-01: Login- und Passwortwechsel-Rate-Limit per Parallelität umgehbar (TOCTOU)

**File:** `server/routes/auth.mjs:76-89` und `server/routes/auth.mjs:125-133`
**Issue:** `limiter.check()` läuft synchron vor `await sql` und `await hasher.verifyPassword(...)`, `limiter.hit()` aber erst nach Abschluss der Ableitung. Alle Requests, die gleichzeitig ankommen, bestehen den Check, bevor auch nur ein Treffer gezählt ist. Der Hasher lässt 2 laufende plus 32 wartende Ableitungen zu (`server/auth/password.mjs:52`). Ein Angreifer kann also pro Fenster rund 34 Passwörter gegen eine E-Mail testen statt der vorgesehenen 5 (`AUTH_LIMITS.loginEmail`), und das alle 15 Minuten wieder. Beim Passwortwechsel (`/api/auth/password`) gilt dasselbe für das alte Passwort, wenn ein Angreifer eine gestohlene Sitzung hat. Es gibt keinen Test mit parallelen Requests, der das abdeckt.
**Fix:** Den Versuch vor der Ableitung reservieren und nur bei Erfolg zurücknehmen:
```js
const a = limiter.hit(ipKey, limits.loginIp);
if (a.limited) return limited(c, a);           // hit zählt sofort, Ergebnis enthält diesen Versuch
const b = limiter.hit(mailKey, limits.loginEmail);
if (b.limited) return limited(c, b);
// ... verify ...
if (ok) limiter.reset(mailKey);
```
Dafür `result()` auf `arr.length > limit` umstellen, damit der Versuch, der das Limit erreicht, noch erlaubt ist (oder `limit - 1` vergleichen). Einen Test mit `Promise.all` aus 10 gleichzeitigen Fehlversuchen ergänzen, der höchstens `limit` Ableitungen erwartet (`hasher.state.derivations`).

### CR-02: Abmelden bleibt hängen, wenn die Serversitzung schon ungültig ist (z. B. nach Passwortwechsel)

**File:** `src/app/auth/http-gateway.js:56-63, 96-103`, `server/middleware/session.mjs:4-9`, `src/app/shell.js:51-58`
**Issue:** `POST /api/auth/logout` steht nicht in `PUBLIC_ROUTES`. Ist die Sitzung abgelaufen oder gelöscht, antwortet der Server mit `401 UNAUTHENTICATED`. Genau das passiert auf allen anderen Geräten nach einem Passwortwechsel ("Andere Geräte wurden abgemeldet"). `UNAUTHENTICATED` steht nicht in `AUTH_CODES`, daher wirft `request()` einen `AuthError(STORAGE)`. `logOut()` löscht im `finally` zwar den Marker, gibt den Fehler aber weiter. In `shell.js` steht `await gateway.logOut()` ohne try/catch, daher werden weder der Flash gesetzt noch `location.replace('/login')` ausgeführt. Der Nutzer klickt "Abmelden" und es passiert nichts sichtbar (Unhandled Rejection), obwohl der Marker schon gelöscht ist. Dasselbe gilt bei einem Netzwerkfehler. Dann bleibt außerdem die Serversitzung gültig, während die UI "abgemeldet" annimmt.
**Fix:** 401 beim Logout als Erfolg behandeln und den Aufrufer absichern:
```js
// http-gateway.js
async logOut() {
  const marker = this.session.readSession();
  try {
    if (marker && marker.accountId !== GUEST_ID) {
      await this.request('POST', '/api/auth/logout', {}).catch((e) => {
        if (e?.code !== 'UNAUTHENTICATED') throw e;
      });
    }
  } finally {
    this.session.clearSession();
  }
}
```
Dazu `UNAUTHENTICATED` in `AUTH_CODES` aufnehmen (siehe WR-03). In `shell.js` um `await gateway.logOut()` ein `try { … } finally { … location.replace('/login') }` legen. Alternativ `POST /api/auth/logout` in die Allowlist aufnehmen (der Handler verträgt fehlende Tokens schon).

### CR-03: "Konto löschen" im Servermodus löscht das Serverkonto nicht, meldet aber Erfolg

**File:** `src/app/auth/http-gateway.js:130-133`, Aufruf in `src/app/data-settings.js:227-235`
**Issue:** `ServerAuthGateway.deleteAccount` leitet an `LocalAuthGateway.deleteAccount` weiter. Dort ist `registry.setDeleting(serverId)` ein No-op (kein lokaler Registry-Eintrag, `registry.js:71`). Gelöscht werden nur die lokale IndexedDB und der Marker. Danach setzt `data-settings.js` den Flash `auth.accountDeleted` ("Dein Konto wurde gelöscht."). Auf dem Server bleiben die `users`-Zeile (Name, E-Mail, Passwort-Hash) und alle Sitzungen erhalten. Das HttpOnly-Cookie ist weiter gültig, und ein erneuter Login funktioniert sofort. Die UI behauptet eine Löschung, die nicht stattfindet. Das verletzt das Recht auf Löschung (DSGVO Art. 17), und der Nutzer bekommt eine falsche Auskunft. Der Code-Kommentar "Server-Kontolöschung folgt später" ändert daran nichts, solange die Funktion in der UI erreichbar ist.
**Fix:** Bis zur Server-Route die Kontolöschung im Servermodus ausblenden (in `settings.js` analog zu `password-section` steuern) oder eine Route `DELETE /api/auth/me` einführen (Passwortbestätigung, `delete from users where id = …` mit Cascade auf `sessions`, Cookie löschen) und im Gateway zuerst den Server, dann lokal löschen:
```js
async deleteAccount(opts) {
  await this.request('DELETE', '/api/auth/me', {});
  return this.local.deleteAccount(opts);
}
```

## Warnings

### WR-01: Remember-Cookie hat feste 30 Tage, unabhängig von SESSION_REMEMBER_DAYS

**File:** `server/auth/cookie.mjs:5,17`
**Issue:** `REMEMBER_MAX_AGE = 30 * 86400` ist fest eingetragen, während `sessionRememberDays` per Konfiguration zwischen 1 und 365 liegen darf (`config.mjs:122`) und die absolute Sitzungsdauer bestimmt (`sessions.mjs:22`). Bei `SESSION_REMEMBER_DAYS=90` verwirft der Browser das Cookie nach 30 Tagen, obwohl die Sitzung noch gültig ist. Bei kleineren Werten lebt das Cookie länger als die Sitzung.
**Fix:** `maxAge` aus der Konfiguration ableiten: `const rememberMaxAge = config.sessionRememberDays * 86400;` (Hono begrenzt auf 400 Tage, 365 passt).

### WR-02: Rate-Limit pro voller IPv6-Adresse, außerdem per Key-Flut leerbar

**File:** `server/middleware/rate-limit.mjs:13,40,49-62`
**Issue:** `getClientIp` liefert die volle Adresse. Bei IPv6 verfügt ein Angreifer typischerweise über ein /64, also beliebig viele Adressen, und `loginIp`/`signupIp`/`signupCodeIp` wirken dann nicht. Damit bleibt nur das Limit pro E-Mail. Das lässt sich aber auch leeren: `hit()` verwirft bei mehr als `maxKeys` (10 000) Einträgen die ältesten Keys. Fehlgeschlagene Code-Versuche (`signup-code:ip:*`, ohne Hash-Ableitung, also billig) oder Logins mit Zufalls-E-Mails von rotierenden Adressen schieben den Zähler des Opfers aus der Map, und danach ist das Limit pro E-Mail zurückgesetzt.
**Fix:** IPv6-Adressen auf das /64-Präfix normalisieren, bevor der Key gebildet wird. Getrennte Maps (oder getrennte `maxKeys`) je Limit-Art verwenden, damit billige IP-Keys keine E-Mail-Zähler verdrängen. Alternativ bei voller Map neue Keys ablehnen bzw. als limitiert werten statt alte zu verwerfen.

### WR-03: Unbekannte Server-Codes werden zu STORAGE und erzeugen irreführende Meldungen

**File:** `src/app/auth/http-gateway.js:10,57-63`, `src/app/auth/gateway.js:4-13`
**Issue:** `KNOWN` enthält weder `UNAUTHENTICATED` noch `CSRF`, `PAYLOAD_TOO_LARGE`, `INTERNAL` oder `UNSUPPORTED_MEDIA_TYPE`. Alles davon wird zu `STORAGE`, ebenso jeder Netzwerkfehler (Zeile 52). Die UI zeigt dann `error.storage`, im Servermodus also einen Speicherfehler, obwohl die Sitzung abgelaufen ist (z. B. Umbenennen oder Passwortwechsel nach Abmeldung auf einem anderen Gerät) oder der Server nicht erreichbar ist. Der Nutzer wird bei 401 nicht zum Login geleitet.
**Fix:** `UNAUTHENTICATED` und einen eigenen Netzwerkcode (z. B. `NETWORK`) in `AUTH_CODES` aufnehmen. Bei `UNAUTHENTICATED` zentral den Marker löschen und auf `/login?next=…` umleiten. Für `NETWORK` den vorhandenen Text `auth.error.network` verwenden.

### WR-04: Vorübergehender Ausfall der Servermodus-Probe meldet Server-Nutzer ab

**File:** `src/app/boot-page.js:43-46`, `src/app/auth/server-mode.js:25-40`, `src/app/auth/local-gateway.js:191-199`
**Issue:** Ein Nicht-Gast-Marker löst die Probe aus. Schlägt sie fehl (Timeout 1500 ms bei langsamem Kaltstart oder ausgelastetem Hasher, kurzer Netzwerkfehler, 5xx), fällt `createAuthGateway` stillschweigend auf das lokale Gateway zurück. Dessen `currentAccount()` findet die Server-UUID nicht in der lokalen Registry und ruft `clearSession()` auf. Der Nutzer ist lokal abgemeldet, wird auf `/login` geleitet und muss sich neu anmelden, obwohl Cookie und Serversitzung gültig sind. Auf einer geschützten Seite fehlt dann auch die Probe (kein Marker), bis er wieder über `/login` geht.
**Fix:** Den Modus beim Login im Marker mitschreiben (z. B. `{ accountId, mode: 'server' }`). Ist `mode === 'server'` und die Probe scheitert, `showBootError` mit `auth.error.network` anzeigen, statt auf lokal zurückzufallen und den Marker zu löschen.

### WR-05: Globaler Hasher-Semaphor erlaubt einfachen Login-DoS für alle Nutzer

**File:** `server/auth/password.mjs:24-44,52`, `server/routes/auth.mjs:17-20`
**Issue:** Der Semaphor (2 laufend, 32 in der Warteschlange) gilt prozessweit. Wenige Clients mit parallelen Login-Requests (auch mit unbekannten E-Mails, wegen `verifyDummy`) füllen die Warteschlange, und alle anderen Nutzer bekommen `503 BUSY`. Wegen CR-01 zählt das Rate-Limit diese Requests nicht vorab. Die BUSY-Antworten lösen gar keinen `hit()` aus, sodass ein Angreifer endlos BUSY erzeugen kann, ohne je limitiert zu werden.
**Fix:** Mit CR-01 (Treffer vor der Ableitung zählen) ist der Großteil abgedeckt. Zusätzlich BUSY-Antworten als Treffer für den IP-Key werten und pro IP höchstens eine gleichzeitige Ableitung zulassen.

### WR-06: Health-Check liefert 500 statt 503, wenn ein Cookie mitgesendet wird und die DB hängt

**File:** `server/app.mjs:54,58-65`, `server/middleware/session.mjs:14-24`
**Issue:** Die Session-Middleware läuft auch für `GET /api/health` und ruft bei gesetztem Cookie `store.lookup()` ohne Zeitlimit auf. Ist die DB weg, wirft der Aufruf (500 INTERNAL). Hängt der Pool, hängt der Request unbegrenzt, und das Zeitlimit aus WR-04 der Vorphase (`withTimeout`) wird so umgangen. Ein Browser mit Sitzung erhält also nie die vorgesehene 503-Antwort.
**Fix:** Die Health-Route vor der Session-Middleware registrieren oder in `createSessionMiddleware` öffentliche Pfade wie `/api/health` überspringen.

## Info

### IN-01: Ungenutzte Methode `deleteOtherSessions`, Logik in der Route dupliziert

**File:** `server/auth/sessions.mjs:72-76`, `server/routes/auth.mjs:137`
**Issue:** Die Route schreibt das gleiche `delete … token_hash <> …` direkt in die Transaktion. Die Store-Methode wird nicht verwendet.
**Fix:** Entfernen oder mit einem `q`-Parameter (Transaktion) wiederverwenden.

### IN-02: Abhängigkeiten per `app.deps` an die Hono-Instanz gehängt

**File:** `server/app.mjs:33-39`
**Issue:** Hono wird um ein eigenes Feld erweitert, das von `main.mjs:96` gelesen wird. Das ist untypisiert und für `@ts-check` ein `any`-Loch.
**Fix:** `createApp` gibt `{ app, deps }` zurück oder exportiert `store` separat.

### IN-03: Rate-Limit-Text ohne Pluralform ("etwa 1 Minuten")

**File:** `src/pages/password-toggle.js:54`, `src/i18n/de.js` (`auth.error.rateLimited`)
**Issue:** Bei `retryAfter <= 60` ergibt sich "Bitte warte etwa 1 Minuten" bzw. "about 1 minutes".
**Fix:** `plural('auth.error.rateLimited', n)` mit `.one`/`.other`-Schlüsseln wie bei `auth.strength.short`.

### IN-04: BUSY (503) wird als "Server nicht erreichbar" angezeigt

**File:** `src/pages/password-toggle.js:61`, `src/pages/signup.js:79`
**Issue:** Der Server ist erreichbar, aber ausgelastet. Der Text führt in die Irre.
**Fix:** Eigenen Schlüssel, z. B. `auth.error.busy` ("Der Server ist gerade ausgelastet …").

### IN-05: Mindestlänge im Stärke-Hinweis fest auf 8

**File:** `src/pages/password-toggle.js:34`
**Issue:** `8 - [...input.value].length` dupliziert `PW_MIN` aus `src/app/auth/password.js`. Wird `PW_MIN` geändert, zeigt der Hinweis falsche Zahlen.
**Fix:** `PW_MIN` und `pwLen` importieren.

### IN-06: Zusätzliche Probe-Requests im rein statischen Betrieb

**File:** `src/app/boot-page.js:43`
**Issue:** Lokal angemeldete Nutzer (Nicht-Gast-Marker) lösen auf jeder geschützten Seite `GET /api/auth/config` aus, das im statischen Hosting 404 liefert (Konsolenrauschen, zusätzlicher Request vor dem ersten Rendern).
**Fix:** Mit dem Modusfeld aus WR-04 nur bei `mode === 'server'` proben.

---

_Reviewed: 2026-12-26T11:15:07Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
