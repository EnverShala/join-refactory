# Phase 10: Authentifizierung und Querschnitt-Schutz - Context

**Gathered:** 2026-12-25
**Status:** Ready for planning
**Mode:** Autonom (Lauf Phasen 9–14). Smart-Discuss-Empfehlungen ohne Rückfrage übernommen; Grundlage `research/ARCHITECTURE.md` (Sitzung und CSRF), `research/PITFALLS.md` (M1, M2, m3, K8), `research/SUMMARY.md` (Phase 3 „Auth“), Phase-8-Config.

<domain>
## Phase Boundary

Server: Nutzer- und Sitzungstabellen, Registrierung je `REGISTRATION=open|code|closed`, Login/Logout, Passwortwechsel, Passwort-Hashing (Argon2id, Fallback scrypt), Sitzungstokens nur als Hash, Default-deny auf `/api/*`, CSRF-Middleware, In-Memory-Rate-Limit. Frontend: Registrierungs- und Login-Maske sprechen im Servermodus mit der API (Code-Feld/Hinweis je Modus, Hinweis „alle Mitglieder sehen dasselbe Board“, Stärke-Hinweis), Passwortwechsel in den Einstellungen. Requirements: AUTH-07, -08, -09, -10, -11, -12, -13, -15.

Nicht in dieser Phase: Entitäten-Routen und `HttpRepository`/Datenmoduswechsel (Phase 11), Ablauf-Umleitung mit Entwurfserhalt AUTH-14 (Phase 11), Konto löschen und eigener Kontakt `users.contact_id`-Verknüpfung in der UI (Phase 13), Passwort-Reset per Mail (AUTH-F1), Sitzungsliste (AUTH-F2).

</domain>

<decisions>
## Implementation Decisions

### Registrierung und Modi
- Modus kommt aus `config.registration` (Phase 8, Default `code`). Öffentlicher Endpunkt `GET /api/auth/config` → `{ registration: 'open'|'code'|'closed' }` (nie den Code selbst).
- `POST /api/auth/signup` `{ name, email, password, code? }`: `open` ohne Code, `code` nur mit gültigem `REGISTRATION_CODE` (zeitkonstanter Vergleich über Hash beider Werte, falscher Code → 403 `REGISTRATION_CODE_INVALID`), `closed` → 403 `REGISTRATION_CLOSED`.
- Erfolgreiche Registrierung meldet direkt an (neue Sitzung, Cookie) und liefert das Konto.
- E-Mail normalisieren (`trim`, NFC, lowercase) → `email_norm text UNIQUE`; Duplikat über `23505` → 409 `EMAIL_TAKEN`. Erkennbarkeit vorhandener E-Mails bei der Registrierung wird bewusst akzeptiert und dokumentiert (kein Mailversand), dafür Rate-Limit.
- Name/E-Mail-Regeln wie im Frontend (bestehende Validierung wiederverwenden, DOM-frei).

### Sitzungen und Cookies
- Token: 32 Zufallsbytes base64url im Cookie, in `sessions` nur `sha256(token)` (`token_hash bytea PK`, `user_id`, `created_at`, `last_seen`, `expires_at`, `remember bool`).
- Cookie: Produktion `__Host-join_session` (`Secure`, `Path=/`, kein `Domain`), Dev ohne Präfix und ohne `Secure` (über `COOKIE_SECURE`); immer `HttpOnly`, `SameSite=Lax`. Konfiguration an genau einer Stelle. Ziel-Host `join.enver-shala.de` (Subdomain, kein Basispfad).
- Lebensdauer: 12 h gleitend, mit `remember` 30 Tage; absolutes Maximum 30 Tage ab Erstellung; `last_seen` höchstens alle ~5 min schreiben.
- Jeder Login und jede Registrierung erzeugt eine neue Sitzung (vorhandene Sitzung aus dem Request wird verworfen). Logout löscht die Sitzung serverseitig und das Cookie; alte Cookie-Werte liefern 401.
- Abgelaufene Sitzungen werden beim Start und stündlich prozessintern gelöscht.

### Passwörter und Stärke-Hinweis
- `crypto.argon2` (Argon2id) wenn verfügbar, Parameter nach aktueller OWASP-Empfehlung (Research bestätigt), sonst `crypto.scrypt` (N=2^17, r=8, p=1, `maxmem` angehoben). Selbstbeschreibender PHC-artiger String (Algorithmus, Parameter, Salt, Hash) für spätere Upgrades.
- Passwort NFKC-normalisieren, Länge 8–128 Zeichen (`PW_MIN`/`PW_MAX` aus `src/app/auth/password.js`), keine Kompositionsregeln.
- Login mit unbekannter E-Mail verifiziert gegen einen Dummy-Hash (gleiche Antwort `INVALID_CREDENTIALS` 401, gleiche Zeit). Hash-Operationen über eine kleine Semaphore begrenzen (DoS).
- `POST /api/auth/password` `{ oldPassword, newPassword }`: altes Passwort erforderlich; danach alle anderen Sitzungen löschen, aktuelle rotieren.
- Stärke-Hinweis rein lokal (kein Fremddienst): DOM-freies Modul mit Mindestlänge und kleiner, selbst gehosteter Liste häufiger Passwörter (DE/EN, wenige hundert Einträge); Anzeige bei Registrierung und Passwortwechsel, höflich per Live-Region angesagt. Der Hinweis blockiert nicht (Server erzwingt nur die Länge).

### Querschnitt-Schutz
- Default-deny-Middleware auf `/api/*`; Allowlist nur `GET /api/health`, `GET /api/auth/config`, `POST /api/auth/signup`, `POST /api/auth/login`. Ein Test iteriert alle registrierten Routen und erwartet ohne Cookie 401 `UNAUTHENTICATED`.
- CSRF-Middleware für alle unsicheren Methoden (auch Login/Signup): `Sec-Fetch-Site` muss `same-origin` sein; fehlt der Header, muss `Origin` zum Host passen; fehlt beides → 403 `CSRF`. JSON-Routen verlangen `Content-Type: application/json` (sonst 415). Nicht `hono/csrf` allein.
- Rate-Limit in-memory (Sliding Window) pro IP und pro normalisierter E-Mail für Login und Signup; 429 `RATE_LIMITED` mit `Retry-After`. IPs nur flüchtig im Speicher, nie in DB/Logs. `X-Forwarded-For` nur bei `TRUST_PROXY=true`. Konkrete Grenzwerte setzt der Planner nach Research (Richtwert: 5 Fehlversuche/15 min je E-Mail, 20/15 min je IP).
- Einheitliche Fehlerantwort `{ error: { code } }`, keine Stacktraces/SQL-Texte; JSON-Body-Limit klein (z. B. 16 KB) für Auth-Routen.
- `GET /api/auth/me` (Konto), `PATCH /api/auth/me` (Name ändern = `renameCurrent`). `DELETE /api/auth/me` erst in Phase 13.

### Frontend-Anbindung
- Neues `HttpAuthGateway` (implementiert das bestehende `AuthGateway`-Interface aus `src/app/auth/gateway.js`, plus `changePassword`), Fehler auf `AUTH_CODES` abgebildet (ergänzt um Codes für Rate-Limit, Code ungültig, geschlossen).
- Servermodus-Erkennung: Seite wird vom Node-Server ausgeliefert und `GET /api/auth/config` antwortet → Servermodus für Login/Signup/Settings. Statischer Betrieb (`npm run serve`) bleibt unverändert lokal (bestehende E2E-Tests bleiben grün).
- Gast-Login bleibt lokal. Die Boarddaten bleiben in Phase 10 lokal; der Wechsel auf `HttpRepository` erfolgt in Phase 11.
- Signup-Maske: Code-Feld nur bei `code`, bei `closed` Hinweis statt Formular, immer sichtbarer Hinweis „Alle Mitglieder sehen dasselbe Board“. Fehlermeldungen ohne Enumerations-Leck beim Login. i18n DE/EN, WCAG 2.2 AA wie bestehende Formulare.
- Einstellungen: Abschnitt „Passwort ändern“ (nur Servermodus).

### Claude's Discretion
- Dateiaufteilung unter `server/auth/`, `server/middleware/`, `server/routes/`; Migrationsname (nächste freie Nummer, `0005_auth.sql`); konkrete Argon2-/Rate-Limit-Zahlen nach Research; Testaufteilung; Umfang der Passwortliste.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `server/config.mjs` (REGISTRATION, REGISTRATION_CODE, COOKIE_SECURE, TRUST_PROXY bereits validiert), `server/app.mjs` (`createApp`), `server/main.mjs`, `server/db/*`, `server/test/helpers/test-db.mjs`.
- `src/app/auth/gateway.js` (Interface, `AUTH_CODES`, `AuthError`), `local-gateway.js` (Dummy-Hash-Timing-Muster), `password.js` (`PW_MIN`, `PW_MAX`, `isValidPassword`), `session.js` (Marker, `safeNext`), `login.html`, `signup.html`, `settings.html`.

### Established Patterns
- Hono-App per `createApp({ sql, config })`, Tests per `app.request(...)` ohne Netzwerk.
- Migrationen nummeriert, Checksummen gesperrt; nächste Nummer 0005.
- Frontend: Vanilla ES-Module, i18n-Schlüssel in `i18n/de.js`/`en.js` (gleiche Schlüsselmengen per Test), keine `innerHTML`-Nutzung von Servertexten.

### Integration Points
- Phase 11 hängt Entitäten-Routen hinter dieselbe Session-/CSRF-Middleware und nutzt `users`.
- Phase 13: `users.contact_id`, Konto löschen.

</code_context>

<specifics>
## Specific Ideas

Research-Flag: `crypto.argon2` in Node 24 LTS (Verfügbarkeit ab 24.7?) und scrypt-Fallback, `@hono/node-server` 2.x und `hono/cookie`/`getConnInfo` (Context7), aktuelle OWASP-Parameter, Safari und `Secure`-Cookie auf `localhost`.

</specifics>

<deferred>
## Deferred Ideas

- AUTH-14 (Ablauf mit Rückkehr und Entwurfserhalt) → Phase 11.
- `DELETE /api/auth/me`, Kontolöschung → Phase 13.
- Passwort-Reset/E-Mail-Bestätigung (AUTH-F1), Sitzungsliste (AUTH-F2) → später.

</deferred>
