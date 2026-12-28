---
phase: 10-authentifizierung-und-querschnitt-schutz
fixed_at: 2026-12-28T00:30:00Z
review_path: .planning/phases/10-authentifizierung-und-querschnitt-schutz/10-REVIEW.md
iteration: 1
findings_in_scope: 9
fixed: 9
skipped: 0
status: all_fixed
---

# Phase 10: Code Review Fix Report

**Fixed at:** 2026-12-28T00:30:00Z
**Source review:** .planning/phases/10-authentifizierung-und-querschnitt-schutz/10-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 9 (WR-01 bis WR-05, IN-01 bis IN-04, fix_scope all)
- Fixed: 9
- Skipped: 0

**Abschließende Prüfung (im Hauptrepo nach dem Fast-Forward auf 314a906):**
- `npm run lint`: grün
- `npm run test:unit`: 544 bestanden, 0 fehlgeschlagen
- `npm run test:server:full` (Test-DB-Container lief, wurde nicht gestoppt): 272 bestanden, 0 übersprungen
- `npm run test:e2e:server` (Worktree): 15 bestanden, darunter 4 neue Tests
- Statische E2E `auth.spec.js`, `data.spec.js`, `a11y.spec.js` (Worktree): 244 bestanden, 2 flaky. Die flaky Fälle betreffen den Gast-Login in `prepare()` von `a11y.spec.js`. Sie treten auf dem Ausgangsstand bca585c genauso auf (4 von 64 bei `--repeat-each=4`) und haben mit diesen Fixes nichts zu tun.

## Fixed Issues

### WR-01: `HEAD /api/health` antwortet 401 UNAUTHENTICATED

**Files modified:** `server/middleware/session.mjs`, `server/test/auth/health-session.test.mjs`
**Commit:** 14736ae
**Applied fix:** `'HEAD /api/health'` steht jetzt in `PUBLIC_ROUTES`. Der Health-Test prüft für GET und HEAD den Status 200, mit und ohne Cookie. Der Test war vorher rot (HEAD gab 401).

### WR-02: Voller `signup-code:ip`-Bucket sperrt die Registrierung für alle neuen IPs

**Files modified:** `server/middleware/rate-limit.mjs`, `server/app.mjs`, `server/test/auth/rate-limit.test.mjs`, `server/test/auth/signup-limits.test.mjs` (neu)
**Commit:** 47b7486
**Applied fix:** Neue Schlüssel lehnt `makeRoom` nur noch in E-Mail-Buckets ab (Name endet auf `:email`), und zwar wenn alle Einträge am Limit sind. IP-Buckets und sonstige Buckets verdrängen immer den schwächsten Eintrag. `createApp` nimmt optional einen `limiter` entgegen, damit Tests einen kleinen `maxKeys` nutzen können. Neue Tests: je IP-Bucket ein Limiter-Test sowie ein Routentest, der den Code-Bucket mit `maxKeys: 3` füllt und eine neue IP mit gültigem Code durchlässt (201). Beide waren vorher rot.
**Hinweis:** Das ist eine bewusste Abwägung zugunsten der Verfügbarkeit. Ein Angreifer mit sehr vielen /64-Präfixen kann bei vollem Bucket eigene, schon gesperrte IP-Einträge verdrängen und so mehr Code-Versuche bekommen. Bei 65 536 /64-Schlüsseln aus einem /48 hatte er aber ohnehin rund 650 000 Versuche pro Stunde. Gegen Raten hilft deshalb nur ein langer Registrierungscode.

### WR-03: Probe-Antworten mit 4xx oder Nicht-JSON melden Server-Nutzer weiterhin ab

**Files modified:** `src/app/auth/server-mode.js`, `src/app/boot-page.js`, `test/unit/http-gateway.test.mjs`
**Commit:** 09966e9 (E2E-Test für 403 HTML mit Server-Marker in 771a035)
**Applied fix:** `detectServerMode` wertet nur noch 404 als statischen Betrieb. Bei 5xx, Netzfehler und Timeout liefert die Probe weiterhin `transient`. Andere 4xx, 200 ohne JSON und JSON ohne `registration` gelten als `ambiguous`. Die neue reine Funktion `serverUnreachable(marker, path, serverMode)` entscheidet: Bei Server-Marker führen `transient` und `ambiguous` zu `AuthError(NETWORK)`. Der Nutzer bleibt angemeldet und sieht "Der Server ist nicht erreichbar". Ein Rückfall auf das lokale Gateway, der den Marker löschen würde, findet nicht statt.
**Status:** fixed: requires human verification (Logik der Klassifikation)

### WR-04: Probe-Ausfall ohne Marker auf /login und /signup schaltet still in die lokale Simulation

**Files modified:** `src/app/auth/server-mode.js`, `src/app/boot-page.js`, `src/i18n/de.js`, `src/i18n/en.js`, `test/unit/http-gateway.test.mjs`, `test/e2e-server/auth-server.spec.js`, `test/unit/budget.test.mjs`
**Commit:** 771a035
**Applied fix:** Ohne Marker auf `/login` und `/signup` führt ein vorübergehender Probe-Fehler (Netz, Timeout, 5xx) zu `AuthError(NETWORK)`, nicht zum lokalen Gateway. `/settings` ist ausgenommen, weil die Seite ohne Marker ohnehin zu `/login` weiterleitet. Bei 404, also echtem Static Hosting, und bei mehrdeutigen Antworten (Static-Fallback-Seiten) bleibt der lokale Betrieb. `showBootError` zeigt die Meldung `auth.error.network` mit `role="alert"` an. Auf `public-only`-Seiten sperrt die Funktion zusätzlich die nicht verdrahteten Formularfelder, sodass weder ein lokales Konto entsteht noch ein Formular ins Leere abgeschickt wird. Bei NETWORK gibt es außerdem den Knopf "Erneut versuchen" bzw. "Try again" (neuer Schlüssel `auth.error.retry`, in de und en identisch angelegt). Neue Tests: Unit-Tests für die Entscheidung und Server-E2E für `/login` und `/signup` mit abgebrochener Probe. Diese prüfen Fehlermeldung, gesperrtes Submit, das Fehlen eines Markers, axe ohne Verstöße und die Wiederherstellung nach "Erneut versuchen".
**Budget:** Das JS-Budget für `login.html` steigt von 52 auf 53 KB (gemessen 53 259 B gzip, vorher 52 808 B). Die Kommentare sind schon gekürzt, die übrigen Seiten bleiben im Budget.
**Status:** fixed: requires human verification (Logik der Probe-Entscheidung, bitte einmal manuell mit Screenreader prüfen)

### WR-05: Signup gibt Reservierungen bei BUSY und Serverfehler nicht frei

**Files modified:** `server/routes/auth.mjs`, `server/test/auth/signup-limits.test.mjs`
**Commit:** 0e63516
**Applied fix:** Beim Signup ruft der Code jetzt `failed(c, err, { onBusy: [mailRes], onError: [ipRes, mailRes] })` auf, wie beim Login. `EMAIL_TAKEN` zählt weiterhin. Der Kommentar ist angepasst. Neue Tests: Ein DB-Fehler gibt Reservierungen und den In-flight-Platz frei, und drei BUSY sperren die E-Mail nicht. Beide waren vorher rot.

### IN-01: `check()` und `hit()` werden im Produktivcode nicht mehr verwendet

**Files modified:** `server/middleware/rate-limit.mjs`, `server/test/auth/rate-limit.test.mjs`
**Commit:** 7a18bc7
**Applied fix:** `hit()` ist entfernt. `check()` bleibt als reiner Lesezugriff, weil die Tests für volle Buckets einen Lesezugriff ohne Nebenwirkung brauchen. Ein Peek per `reserve()` würde dort verdrängen. Die Doku dazu: "Gezählt wird ausschließlich atomar per reserve()". Die Tests nutzen jetzt `reserve()`, und ein Test sichert, dass es `hit` nicht mehr gibt.

### IN-02: "Konto löschen" ist kurz sichtbar und bleibt bei Importfehler sichtbar

**Files modified:** `settings.html`, `src/pages/settings.js`, `test/unit/html-rules.test.mjs`
**Commit:** a024b92
**Applied fix:** Die Logik ist umgekehrt. `settings.html` liefert `#account-delete-row` mit `hidden` aus. `settings.js` blendet die Zeile erst nach `initDataSettings` ein und nur für lokale Konten und Gäste. Im Servermodus oder nach einem Boot- oder Importfehler bleibt sie verborgen. Ein Unit-Test sichert das `hidden` im HTML. Die vorhandenen E2E für Konto löschen (lokal) und für das Ausblenden (Server) sind grün.

### IN-03: Parameter `plural` in `initStrengthHint` verdeckt den neuen Import

**Files modified:** `src/pages/password-toggle.js`, `src/pages/signup.js`, `src/pages/settings-password.js`
**Commit:** f5d7eec
**Applied fix:** Der Parameter ist entfernt, und `initStrengthHint` nutzt den Import aus `i18n.js`. Die Aufrufer übergeben nur noch `assess` und importieren `plural` nicht mehr. Das ist eine reine Umstrukturierung, deshalb gibt es keinen roten Test. Abgedeckt ist sie durch die E2E-Prüfungen des Stärke-Hinweises in Signup und Einstellungen.

### IN-04: Falsches altes Passwort beim Passwortwechsel verbraucht das Login-Kontingent der E-Mail

**Files modified:** `src/pages/settings-password.js`, `src/i18n/de.js`, `src/i18n/en.js`, `test/e2e-server/auth-server.spec.js`
**Commit:** 314a906
**Applied fix:** Umgesetzt ist die Dokumentations-Variante. Das gemeinsame Limit `login:email` bleibt bewusst, denn eine übernommene Sitzung soll kein zusätzliches Passwort-Orakel bekommen. Die 429-Meldung im Passwortwechsel ergänzt jetzt `settings.password.rateLimitedLogin`: "Solange ist auch die Anmeldung mit diesem Konto gesperrt, …" bzw. auf Englisch "Signing in to this account is also paused …". Der Text entsteht erst beim Zeichnen und folgt deshalb dem Sprachwechsel. Ein Server-E2E mit simulierter 429-Antwort war vorher rot.

---

_Fixed: 2026-12-28T00:30:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
