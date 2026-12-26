---
phase: 10-authentifizierung-und-querschnitt-schutz
verified: 2026-12-26T12:00:00Z
status: gaps_found
score: 4/5 must-haves verified
overrides_applied: 0
gaps:
  - truth: "Falsche E-Mail und falsches Passwort liefern dieselbe Antwort in gleicher Zeit; wiederholte Versuche pro IP und E-Mail werden gedrosselt, ohne IPs dauerhaft zu speichern (ROADMAP SC3, AUTH-11)"
    status: partial
    reason: "Gleiche Antwort, gleiche Ableitung und In-Memory-Speicherung sind erfüllt. Die Drosselung greift aber nicht bei parallelen Anfragen: limiter.check() läuft vor der Passwortprüfung, limiter.hit() erst danach. Nachgemessen: 34 gleichzeitige Fehlversuche auf eine E-Mail ergeben 34x 401 und 34 Ableitungen (vorgesehen: höchstens 5), erst die Anfrage danach erhält 429."
    artifacts:
      - path: "server/routes/auth.mjs"
        issue: "Login (Zeilen mit limiter.check/hit für loginIp und loginEmail) und Passwortwechsel (limiter.check/hit für loginEmail) zählen erst nach der Ableitung (TOCTOU, CR-01)"
      - path: "server/middleware/rate-limit.mjs"
        issue: "result() verwendet arr.length < limit; beim Reservieren vor der Prüfung muss der Grenzfall angepasst werden"
    missing:
      - "Versuch vor der Ableitung zählen (reservieren) und bei Erfolg zurücknehmen, für Login und Passwortwechsel; bei loginIp darf ein erfolgreicher Login nicht dauerhaft mitzählen"
      - "Test mit Promise.all aus deutlich mehr als 5 gleichzeitigen Fehlversuchen, der höchstens limit Ableitungen erwartet (hasher.state.derivations), auch für /api/auth/password"
deferred:
  - truth: "Konto löschen entfernt das Serverkonto samt Sitzungen (CR-03)"
    addressed_in: "Phase 13"
    evidence: "Phase 13 SC4: 'Nutzer löscht sein Konto nach Passwortbestätigung; Sitzungen, Konto und eigener Kontakt verschwinden'; ACC-04; 10-CONTEXT: 'DELETE /api/auth/me erst in Phase 13'"
  - truth: "Abgelaufene Sitzung führt während der Nutzung mit Hinweis zum Login (betrifft CR-02 nur teilweise)"
    addressed_in: "Phase 11"
    evidence: "Phase 11 SC6 und AUTH-14"
human_verification:
  - test: "Nach dem Deploy auf join.enver-shala.de mit COOKIE_SECURE=true in den DevTools die Cookies prüfen"
    expected: "Cookie __Host-join_session mit Secure, HttpOnly, SameSite=Lax, Path=/"
    why_human: "Braucht einen Produktiv-Host mit HTTPS. Die Konfiguration ist nur per Test belegt, der Standardwert von COOKIE_SECURE ist false."
  - test: "NVDA mit Firefox: auf Registrierung und Passwortwechsel ein Passwort tippen"
    expected: "Der Stärke-Hinweis wird höflich angesagt"
    why_human: "Screenreader-Ausgabe ist nur mit Hilfstechnik prüfbar"
---

# Phase 10: Authentifizierung und Querschnitt-Schutz, Prüfbericht

**Phasenziel:** Nutzer können sich je nach Registrierungsmodus registrieren, anmelden und abmelden, und jede API-Route entsteht hinter Default-deny, CSRF-Schutz und Rate-Limit
**Geprüft:** 2026-12-26
**Status:** gaps_found
**Erneute Prüfung:** Nein, Erstprüfung

## Zielerreichung

### Beobachtbare Wahrheiten (ROADMAP-Erfolgskriterien, PLAN-must_haves zugeordnet)

| # | Wahrheit | Status | Nachweis |
|---|----------|--------|----------|
| 1 | Registrierung je Modus open, code, closed; Maske mit Code-Feld bzw. Hinweis und Board-Hinweis | VERIFIED | `server/routes/auth.mjs` (closed 403, Code per timingSafeEqual, EMAIL_TAKEN 409), `src/pages/signup.js` (Code-Feld, closed-card, shared-board-hint). Server-E2E für Modus code grün. Die Modi open und closed sind serverseitig durch `signup.db.test.mjs` abgedeckt, im Browser nur per Code gelesen. |
| 2 | Login bleibt über Seitenwechsel, neue Sitzung je Login, Abmelden macht die Sitzung ungültig | VERIFIED (mit Warnung W-01) | `store.rotate` bei Signup, Login und Passwortwechsel; `store.delete` bei Logout; `cookie.mjs` mit Präfix host bei Secure. E2E: alter Cookie liefert nach Logout 401. |
| 3 | Gleiche Antwort und Zeit; Drosselung pro IP und E-Mail; keine dauerhafte IP-Speicherung | FAILED (teilweise) | `verifyDummy` und In-Memory-Limiter vorhanden. Drosselung per Parallelität überschreitbar (siehe Lücke). |
| 4 | Passwortwechsel mit altem Passwort, andere Sitzungen beendet, Stärke-Hinweis ohne Fremddienst | VERIFIED | Transaktion mit update und delete, danach rotate. `strength.js` mit lokaler Liste. `settings-password.js` in `settings.js` eingebunden. E2E: zweite Sitzung liefert danach 401. |
| 5 | Nur Argon2id/scrypt-Hash und Token-Hash in der DB; 401 ohne Cookie, 403 bei fremdem Origin | VERIFIED | `password.mjs`, `sessions.mjs` (sha256), Migration 0005. `default-deny.test.mjs` iteriert `app.routes`. |

**Ergebnis:** 4/5

### Artefakte und Verdrahtung

| Artefakt | Status | Details |
|----------|--------|---------|
| `server/migrations/0005_auth.sql` | VERIFIED | users, sessions mit Cascade und Check-Constraint |
| `server/auth/{password,sessions,cookie,email}.mjs` | VERIFIED | in `app.mjs` und `routes/auth.mjs` genutzt |
| `server/middleware/{errors,csrf,rate-limit,session}.mjs` | VERIFIED | `app.use('/api/*', ...)` vor allen Routen: CSRF, Body-Limit, Sitzung, Default-deny |
| `server/routes/auth.mjs` | VERIFIED (Lücke bei Zählung) | `registerAuthRoutes(app, app.deps)` |
| `server/main.mjs` | VERIFIED | purgeExpired beim Start und stündlich, clearInterval beim Herunterfahren |
| `src/app/auth/{http-gateway,server-mode,strength,common-passwords}.js` | VERIFIED | `boot-page.js` wählt das Gateway nach Probe; Daten kommen aus `/api/auth/*` |
| `src/pages/{signup,login,settings,settings-password}.js` und HTML | VERIFIED | Formulare an das Gateway gebunden |
| `playwright.server.config.js`, `tools/e2e-server.mjs`, `test/e2e-server/auth-server.spec.js` | VERIFIED | Lauf ausgeführt |

### Verhaltensprüfungen

| Prüfung | Ergebnis | Status |
|---------|----------|--------|
| `npm run test:e2e:server` (selbst ausgeführt) | 8/8 bestanden, inklusive axe DE und EN | PASS |
| 34 parallele Fehlversuche gegen `createApp` (Stub-Store und Stub-SQL) | 34x 401, 34 Ableitungen, danach 429 | FAIL |
| 100 parallele Fehlversuche | 34x 401, 66x 503 BUSY, danach 429 | FAIL |
| `ServerAuthGateway.logOut()` bei Antwort 401 | wirft STORAGE, Marker gelöscht | FAIL (W-01) |
| `test:unit` 529/529, `test:server` 229/229, `lint` | laut Orchestrator grün, nicht erneut ausgeführt | nicht selbst geprüft |

Probes: keine vorhanden oder deklariert.

### Abdeckung der Anforderungen

| Anforderung | Pläne | Status | Nachweis |
|-------------|-------|--------|----------|
| AUTH-07 | 03, 05, 06 | SATISFIED | Wahrheit 1 |
| AUTH-08 | 01, 03, 04, 06 | SATISFIED (Produktiv-Cookie: Mensch) | Wahrheit 2; siehe W-03 |
| AUTH-09 | 03, 04, 06 | SATISFIED (mit W-01) | Wahrheit 2 |
| AUTH-10 | 01 | SATISFIED | Wahrheit 5 |
| AUTH-11 | 02, 03, 05 | BLOCKED (teilweise) | Lücke CR-01 |
| AUTH-12 | 02, 03, 06 | SATISFIED | Wahrheit 5 |
| AUTH-13 | 03, 04, 05, 06 | SATISFIED | Wahrheit 4; Limit des alten Passworts von CR-01 betroffen |
| AUTH-15 | 04, 05, 06 | SATISFIED | Wahrheit 4 |

Alle acht IDs sind von Plänen beansprucht, keine verwaisten. AUTH-14 ist laut REQUIREMENTS.md Phase 11 zugeordnet. REQUIREMENTS.md führt AUTH-11 bereits als "Complete"; das sollte erst nach Schließen der Lücke gelten.

### Bewertung der drei Review-Blocker

| Befund | Bestätigt | Einstufung für Phase 10 |
|--------|-----------|-------------------------|
| CR-01 Rate-Limit parallel umgehbar | Ja, nachgemessen | **BLOCKER.** Die Überschreitung ist durch die Hasher-Warteschlange begrenzt (etwa 34 bis 40 statt 5 je Fenster und E-Mail), das Limit hält also gerade beim Brute-Force-Fall nicht. Keine spätere Phase deckt das ab, die Korrektur ist klein. |
| CR-02 Logout nach ungültiger Sitzung | Ja, nachgemessen | **WARNING (W-01).** Die Sitzung ist in diesem Fall serverseitig bereits ungültig, ein zweiter Klick leitet weiter, weil der Marker schon gelöscht ist. |
| CR-03 Konto löschen nur lokal | Ja, per Code (`http-gateway.js` `deleteAccount` leitet an das lokale Gateway) | **Zurückgestellt auf Phase 13**, aber Warnung W-02 wegen der falschen Erfolgsmeldung. |

### Warnungen

| Nr. | Datei | Befund | Empfehlung |
|-----|-------|--------|------------|
| W-01 | `src/app/auth/http-gateway.js`, `src/app/shell.js` | Erster Klick auf "Abmelden" bewirkt nichts, wenn die Sitzung serverseitig weg ist (etwa nach Passwortwechsel auf anderem Gerät); geschützte Seite bleibt sichtbar. Bei Netzwerkfehler bleibt zusätzlich die Serversitzung gültig, und der zweite Klick meldet trotzdem "abgemeldet". | 401 beim Logout als Erfolg werten, Fehler in `shell.js` abfangen und anzeigen. Zusammen mit der Lücke beheben. |
| W-02 | `src/app/data-settings.js`, `src/app/auth/http-gateway.js` | Im Servermodus meldet die UI "Konto gelöscht", obwohl Nutzerzeile, Hash und Sitzungen bleiben. | Entscheidung des Entwicklers: Aktion im Servermodus bis Phase 13 ausblenden. Vor einem produktiven Deploy zwingend (DSGVO Art. 17). |
| W-03 | `server/auth/cookie.mjs` | Remember-Cookie fest 30 Tage, `SESSION_REMEMBER_DAYS` ist konfigurierbar (Review WR-01). | `maxAge` aus der Konfiguration ableiten. |
| W-04 | `src/app/boot-page.js`, `server-mode.js` | Schlägt die Modus-Probe kurz fehl, fällt das Frontend auf lokal zurück und löscht den Marker (Review WR-04, per Code bestätigt). | Spätestens mit SYNC-09 in Phase 11 lösen (kein Rückfall im Server-Modus). |

Die übrigen Review-Warnungen (WR-02, WR-03, WR-05, WR-06) wurden nicht gesondert nachgestellt; sie blockieren kein Erfolgskriterium.

### Anti-Patterns

Keine TBD-, FIXME-, XXX- oder TODO-Marker in `server/auth`, `server/routes`, `server/middleware`, `src/app/auth`, `src/pages`. Keine Stubs gefunden.

### Menschliche Prüfung erforderlich

1. **Produktiv-Cookie:** nach Deploy `__Host-join_session` mit Secure, HttpOnly, SameSite=Lax prüfen.
2. **Screenreader:** Ansage des Stärke-Hinweises mit NVDA und Firefox prüfen.

### Zusammenfassung der Lücken

Registrierung, Login, Logout, Default-deny und CSRF sind vorhanden, verdrahtet und durch Tests belegt. Offen ist eine Lücke: Das Rate-Limit für Login und Passwortwechsel zählt erst nach der Passwortprüfung und lässt sich durch parallele Anfragen überschreiten.

Falls diese Abweichung bewusst akzeptiert werden soll, kann im Frontmatter ergänzt werden:

```yaml
overrides:
  - must_have: "wiederholte Versuche pro IP und E-Mail werden gedrosselt"
    reason: "{Begründung}"
    accepted_by: "{Name}"
    accepted_at: "{ISO-Zeitstempel}"
```

Empfohlen ist die Korrektur, nicht der Override.

---

_Prüfer: Claude (gsd-verifier)_
