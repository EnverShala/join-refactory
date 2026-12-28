---
phase: quick-261228-ivr
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/pages/login.js
  - src/pages/signup.js
  - src/pages/settings-password.js
  - src/pages/password-toggle.js
  - test/e2e/auth.spec.js
  - test/e2e/data.spec.js
  - test/e2e-server/auth-server.spec.js
  - test/unit/budget.test.mjs
  - server/test/auth/cookie.test.mjs
  - .planning/phases/10-authentifizierung-und-querschnitt-schutz/deferred-items.md
  - .planning/phases/10-authentifizierung-und-querschnitt-schutz/10-HUMAN-UAT.md
autonomous: true
requirements: [W-06]

must_haves:
  truths:
    - "Nach einer 429-Antwort beim Login bleibt der Anmelden-Button fokussierbar, trägt aria-disabled=true, sendet bei Klick oder Enter keine Anfrage und wird nach Ablauf von Retry-After ohne Ansage wieder frei"
    - "Nach INVALID_CREDENTIALS ist das Passwortfeld leer, die E-Mail bleibt erhalten, der Fokus liegt auf der Fehlerzusammenfassung"
    - "Ein Server-Test prüft für die Produktionskonfiguration (COOKIE_SECURE=true über loadConfig), dass __Host-join_session Secure, HttpOnly, SameSite=Lax, Path=/ und kein Domain trägt, mit und ohne Remember (Max-Age = SESSION_REMEMBER_DAYS * 86400 bzw. kein Max-Age)"
    - "E2E belegt: Stärke-Hinweis in Registrierung und Passwortwechsel liegt in einer aria-live=polite-Region, ändert den Text beim Tippen und schreibt bei gleicher Stufe nicht neu"
    - "E2E belegt: Die Probe-Ausfall-Meldung auf /login und /signup erscheint als role=alert, das beim Einfügen bereits Text trägt"
    - "data.spec.js Export ist untersucht; Ursache behoben oder ehrlich als nicht reproduzierbar dokumentiert"
    - "npm test läuft komplett grün, Ergebnis mit Zahlen in der SUMMARY"
  artifacts:
    - path: "src/pages/password-toggle.js"
      provides: "Gemeinsame Sperr-Hilfe für 429 (aria-disabled mit Zeitgeber)"
      contains: "aria-disabled"
    - path: "server/test/auth/cookie.test.mjs"
      provides: "Produktions-Cookie-Test über loadConfig"
      contains: "loadConfig"
    - path: ".planning/phases/10-authentifizierung-und-querschnitt-schutz/10-HUMAN-UAT.md"
      provides: "UAT mit Vermerken zur Automatisierung plus neuer Punkt 3"
      contains: "Screenreader-Ansage der Fehlerzustände"
  key_links:
    - from: "src/pages/login.js"
      to: "src/pages/password-toggle.js"
      via: "Import der Sperr-Hilfe, Aufruf im catch bei code RATE_LIMITED"
      pattern: "RATE_LIMITED"
    - from: "test/e2e-server/auth-server.spec.js"
      to: "/api/auth/login"
      via: "page.route fulfill 429 mit retry-after"
      pattern: "api/auth/login"
---

<objective>
Die offenen Punkte aus Phase 10 schließen: Login-Fehlerzustände laut 10-UI-SPEC.md im Code umsetzen, Produktiv-Cookie-Attribute und Screenreader-relevante Live-Regionen automatisiert absichern, den früher flaky Export-Test untersuchen und am Ende die volle Suite mit Zahlen nachweisen.

Purpose: Vertrag (UI-SPEC) und Code stimmen wieder überein, und die manuellen UAT-Punkte schrumpfen auf das, was wirklich nur ein Mensch prüfen kann.
Output: geänderte Auth-Seiten, neue oder erweiterte Tests, aktualisierte deferred-items.md und 10-HUMAN-UAT.md, SUMMARY mit Testzahlen.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@./CLAUDE.md
@.planning/phases/10-authentifizierung-und-querschnitt-schutz/10-UI-SPEC.md
@.planning/phases/10-authentifizierung-und-querschnitt-schutz/deferred-items.md
@.planning/phases/10-authentifizierung-und-querschnitt-schutz/10-HUMAN-UAT.md
@.planning/quick/261228-1to-e2e-suite-gruen-nach-phase-10/261228-1to-SUMMARY.md

Regeln aus dem Nutzerauftrag (gelten für alle Tasks):
- Alle Ausgaben, Kommentare in Planungsdateien und Commit-Texte auf Deutsch.
- Verboten: `waitForTimeout`, höhere Retries oder Timeouts, `test.skip`/`fixme`, Änderungen an `playwright.config.js` und `playwright.server.config.js`.
- Nicht pushen.

<interfaces>
Bestand (aus dem Code extrahiert, keine weitere Suche nötig):

src/pages/password-toggle.js exportiert:
- `initPasswordToggles(root)`
- `initStrengthHint(input, out, { assess })` -> `paint()`; entprellt 600 ms per setTimeout, schreibt `out.textContent` nur bei geändertem Text.
- `rateLimitedText(err)` -> Text aus `err.retryAfter` (Sekunden, auf Minuten aufgerundet) oder `auth.error.rateLimitedNoTime`.
- `commonAuthError(err)` -> Text für RATE_LIMITED, BUSY, NETWORK, UNAUTHENTICATED, SERVER, STORAGE, sonst null.

src/app/auth/http-gateway.js wirft `AuthError(code, { retryAfter })`; `retryAfter` ist eine positive Zahl in Sekunden aus dem Header `retry-after` oder undefined. RATE_LIMITED ohne Status 429 wird zu SERVER.

src/pages/login.js: `busy(btn, on)` setzt derzeit `btn.disabled`. Fehlerausgabe über `showSummaryOnly(form, text)` aus src/ui/form-errors.js (Zusammenfassung role=alert, fokussiert beim Erscheinen). `rerender` zeichnet bei `localechange` neu.
src/pages/signup.js und src/pages/settings-password.js: gleiche Fehlerstruktur, 429 landet über `commonAuthError` in `showSummaryOnly`.

styles/components/button.css Zeile ~75 hat bereits einen Stil für `&[aria-disabled="true"]`.

server/auth/cookie.mjs: `createSessionCookie({ cookieSecure, sessionRememberDays })` mit `read`, `set(c, token, { remember })`, `clear`. Präfix `host` nur bei secure.
server/config.mjs: `loadConfig(env)` liefert u. a. `cookieSecure` (aus COOKIE_SECURE) und `sessionRememberDays` (aus SESSION_REMEMBER_DAYS, 1..365). Minimal-Env wie in server/test/config.test.mjs: `{ DATABASE_URL: <gültige URL>, REGISTRATION: 'open' }`.
server/test/auth/cookie.test.mjs deckt bereits ab: Produktion ohne Remember (alle Attribute, kein Domain, kein Max-Age), Max-Age bei Remember (30/90/1 Tage), clear, read. LÜCKE: Remember-Variante prüft nur Max-Age, nicht Secure/HttpOnly/SameSite/Path/kein Domain; kein Test geht über `loadConfig` (echte Produktionskonfiguration).

src/app/boot-page.js `showBootError`: erzeugt `<p role="alert" class="boot-error">`, setzt `textContent` VOR dem `prepend`.
test/e2e-server/auth-server.spec.js: Helfer `ready(p)`, `booted(p)`, `freshUser(browser, tag)`, `markers(p)`, Konstante `NETWORK_TEXT`; Tests "Probe-Ausfall ohne Marker auf /login|/signup" (Schleife ~Zeile 251) prüfen bereits `.boot-error[role="alert"]` plus axe; Test "Passwortwechsel: 429-Meldung..." (~Zeile 273) mockt `/api/auth/password` mit 429 und `retry-after: 600`.
test/e2e/auth.spec.js Test "Falsches Passwort: allgemeine Meldung, Feld bleibt gefüllt" (~Zeile 65) erwartet derzeit `#password` = 'falschfalsch' und widerspricht damit der UI-SPEC; er muss angepasst werden.
Stärke-Regionen: `#password-strength` (signup.html, auch im lokalen Modus aktiv) und `#new-password-strength` (settings.html, nur Servermodus), beide `role="status" aria-live="polite" aria-atomic="true"`. Stufen aus src/app/auth/strength.js: empty, too-short (Text enthält Restzeichenzahl, ändert sich pro Zeichen), common, ok, strong (ab STRONG_LEN).
test/unit/budget.test.mjs: `APP_BUDGET_BY_PAGE` mit gzip-Budget je Seite (login.html js 53 KB, signup.html 55 KB, settings.html 53 KB); Kommentar oben dokumentiert jede Anhebung mit Datum und Grund.
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Login-Fehlerzustände umsetzen (429-Sperre per aria-disabled, Passwort leeren bei INVALID_CREDENTIALS) plus E2E und axe</name>
  <files>src/pages/password-toggle.js, src/pages/login.js, src/pages/signup.js, src/pages/settings-password.js, test/e2e/auth.spec.js, test/e2e-server/auth-server.spec.js, test/unit/budget.test.mjs, .planning/phases/10-authentifizierung-und-querschnitt-schutz/deferred-items.md</files>
  <behavior>
    - Server-E2E Login: `/api/auth/login` per `page.route` mit 429, `retry-after: 2`, Body `{ error: { code: 'RATE_LIMITED' } }`. Erwartet: Zusammenfassung role=alert enthält "etwa 1 Minute"; Submit hat `aria-disabled="true"`, ist NICHT `disabled` (toBeEnabled), Fokus liegt auf der Zusammenfassung; ein erneuter Klick und ein Enter im Passwortfeld lösen keine weitere Anfrage aus (Zähler im Route-Handler bleibt 1) und verändern Zusammenfassung und Fokus nicht; nach Ablauf (Assertion `not.toHaveAttribute('aria-disabled')` mit dem Standard-Expect-Timeout, keine Erhöhung, kein waitForTimeout) ist der Button frei, `#announcer` hat keinen neuen Text bekommen, die Zusammenfassung steht weiter da.
    - Server-E2E Login 429 ohne `retry-after`: Text ohne Zeitangabe (`auth.error.rateLimitedNoTime`), Button `aria-disabled="true"`.
    - Server-E2E Signup 429 (Route `/api/auth/signup`): Submit `aria-disabled="true"` und Meldung wie Login (UI-SPEC: "429 wie Login").
    - Server-E2E Passwortwechsel: bestehender 429-Test (~Zeile 273) prüft zusätzlich `aria-disabled="true"` am Button "Passwort ändern".
    - axe (TAGS wie in der Datei) ohne Verstöße auf /login im gesperrten 429-Zustand.
    - Statisches E2E (auth.spec.js, ~Zeile 65) umbenennen in "Falsches Passwort: allgemeine Meldung, Passwortfeld geleert": `#password` hat Wert '', E-Mail-Feld behält den Wert, `.error-summary` ist fokussiert, weiterhin kein `[aria-invalid]`.
    - Server-E2E "Login: falsches Passwort generisch..." (~Zeile 78) prüft zusätzlich, dass `#password` danach leer ist.
  </behavior>
  <action>
Umsetzung der UI-SPEC-Zeilen "401 INVALID_CREDENTIALS" und "429 RATE_LIMITED" aus Abschnitt "Login-Fehlerzustände"; dadurch wird der deferred-items-Punkt aus Plan 10-11 im Code (nicht im Vertrag) gelöst.

1. In src/pages/password-toggle.js eine exportierte Funktion `lockSubmit(btn, err)` ergänzen (JSDoc, `// @ts-check`-tauglich): setzt `aria-disabled="true"` (niemals `disabled`, damit Fokus erhalten bleibt), berechnet die Dauer aus `err.retryAfter` in Sekunden; ohne gültigen Wert gilt ein Default von 30 Sekunden (Ermessensentscheidung, in der SUMMARY begründen: kurz genug, um Nutzer nicht auszusperren, lang genug, um sofortiges Wiederholen zu bremsen); Dauer nach oben auf 24 h begrenzen. Ein laufender Zeitgeber pro Button wird bei erneutem Aufruf ersetzt (WeakMap oder Dataset-freie Closure). Nach Ablauf nur `aria-disabled` entfernen, KEIN `announce`, keine Fokusänderung, Zusammenfassung bleibt stehen. Zusätzlich eine kleine Prüffunktion `isLocked(btn)` (liefert true bei `aria-disabled="true"`) exportieren.
2. src/pages/login.js: Am Anfang des Submit-Handlers, vor `clearErrors`, `if (isLocked(submit)) return;` (Enter und Klick werden ignoriert, Fehlerzustand und Fokus bleiben). Im catch: bei `code === 'INVALID_CREDENTIALS'` das Passwortfeld leeren (`value = ''`), dann `showSummaryOnly` wie bisher (fokussiert die Zusammenfassung). Bei `code === 'RATE_LIMITED'` nach dem Rendern `lockSubmit(submit, err)` aufrufen. `busy(submit, false)` danach darf die Sperre nicht aufheben (busy fasst nur `disabled` und `aria-busy` an; das bleibt so). Der Doppelklick-Schutz während der Anfrage bleibt unverändert.
3. src/pages/signup.js und src/pages/settings-password.js: identisch `isLocked`-Prüfung am Handler-Anfang und `lockSubmit` bei RATE_LIMITED (UI-SPEC: Signup "429 wie Login", Passwortwechsel "429 ... wie Login"). Bei settings-password.js die bestehende `aria-busy`-Prüfung beibehalten.
4. Keine neuen i18n-Schlüssel nötig (Texte existieren). Falls doch einer entsteht: in src/i18n/de.js UND src/i18n/en.js anlegen; der bestehende Unit-Test für identische Schlüsselmengen muss grün bleiben.
5. Tests laut behavior schreiben (zuerst, sie müssen vor der Umsetzung rot sein). Für den Server-E2E-Anfragezähler im `page.route`-Handler eine lokale Variable hochzählen und danach mit `expect.poll` bzw. direkter Prüfung vergleichen. Kein `waitForTimeout`. Die Retry-After-Dauer 2 s liegt sicher unter dem Standard-Expect-Timeout, ohne ihn zu erhöhen.
6. Budget: `npm run test:unit -- --test-name-pattern=budget` bzw. `node --test test/unit/budget.test.mjs` ausführen. Nur wenn login/signup/settings das Budget überschreiten, den betroffenen Wert in `APP_BUDGET_BY_PAGE` um höchstens 1 KB anheben und den Kopfkommentar um Datum 2026-12-28 und Grund ("Login-Fehlerzustände 429-Sperre") ergänzen.
7. deferred-items.md: Den Plan-10-11-Punkt zu "Login-Fehlerzustände" mit "[erledigt, Quick-Task 261228-ivr]" markieren und in einem Halbsatz festhalten: Code an den Vertrag angepasst (aria-disabled-Sperre mit Retry-After, Default 30 s; Passwort geleert bei INVALID_CREDENTIALS).
8. Atomar committen (deutsch, Präfix `feat(261228-ivr):` bzw. `test(261228-ivr):`).
  </action>
  <verify>
    <automated>npm run lint && node --test test/unit/budget.test.mjs && npm run test:unit && npx playwright test --project=edge test/e2e/auth.spec.js && npm run db:test:up && npm run test:e2e:server</automated>
  </verify>
  <done>Login, Signup und Passwortwechsel sperren nach 429 per aria-disabled und geben nach Retry-After (sonst 30 s) still wieder frei; Login leert bei INVALID_CREDENTIALS das Passwort und fokussiert die Zusammenfassung; statisches auth.spec.js und Server-E2E inklusive axe grün; Budget-Test grün; deferred-items.md markiert.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Produktiv-Cookie-Test über loadConfig, E2E für Stärke-Hinweis und role=alert der Probe-Fehler, HUMAN-UAT aktualisieren</name>
  <files>server/test/auth/cookie.test.mjs, test/e2e/auth.spec.js, test/e2e-server/auth-server.spec.js, .planning/phases/10-authentifizierung-und-querschnitt-schutz/10-HUMAN-UAT.md</files>
  <behavior>
    - cookie.test.mjs, neuer describe "Produktionskonfiguration über loadConfig": `loadConfig({ DATABASE_URL: <gültige URL wie in config.test.mjs>, REGISTRATION: 'open', COOKIE_SECURE: 'true', SESSION_REMEMBER_DAYS: '14' })` -> `createSessionCookie(config)`. Für remember=false UND remember=true: Header beginnt mit `__Host-join_session=`, enthält `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, enthält kein `Domain` (case-insensitive). remember=false: kein `Max-Age`. remember=true: `Max-Age=1209600` exakt (Regex mit `(;|$)`). Zusätzlich ohne SESSION_REMEMBER_DAYS: Default 30 Tage -> `Max-Age=2592000`.
    - Statisches E2E (auth.spec.js), Registrierung: `#password-strength` hat `aria-live="polite"` (und role status); nach Tippen einer zu kurzen Eingabe erscheint Text, nach Weitertippen ändert er sich; danach bei einer Eingabe der Stufe ok, gefolgt von einem weiteren Zeichen, das die Stufe ok hält (Länge unter STRONG_LEN, kein Common-Passwort), registriert ein vorab per `page.evaluate` installierter MutationObserver (childList, characterData, subtree) KEINE weitere Mutation.
    - Server-E2E (auth-server.spec.js), Passwortwechsel in /settings: dasselbe für `#new-password-strength`.
    - Server-E2E: In der Schleife "Probe-Ausfall ohne Marker auf ${path}" per `addInitScript` einen MutationObserver installieren, der für jedes eingefügte `[role="alert"]` den `textContent` zum Einfügezeitpunkt protokolliert; erwartet: mindestens ein Eintrag, und jeder protokollierte Text ist nicht leer und enthält NETWORK_TEXT.
  </behavior>
  <action>
1. Cookie: Bestehende Tests in server/test/auth/cookie.test.mjs nicht verändern, nur den neuen describe-Block ergänzen (Lücken laut interfaces: Remember-Variante ohne Attributprüfung, kein Weg über loadConfig). `loadConfig` aus `../../config.mjs` importieren; die gültige DATABASE_URL so bilden wie `URL_OK` in server/test/config.test.mjs. Eine Hilfsfunktion `assertProdAttrs(header)` fasst die Attributprüfungen zusammen. Läuft ohne DB im normalen `npm run test:server`.
2. Stärke-Hinweis-E2E: Deterministisch ohne `waitForTimeout`. Das Entprellen (600 ms setTimeout) über Playwrights `page.clock` steuern: `await page.clock.install()` nach dem Laden der Seite und nach `form[data-ready]` aufrufen (falls die Installation zur Laufzeit nicht greift: vor `page.goto` installieren und dann vor dem Tippen `page.clock.runFor` für das Booten nutzen; Verhalten in der SUMMARY notieren). Nach jedem Tippen `await page.clock.runFor(700)` und dann Text per `toHaveText`/`not.toHaveText` prüfen. Für den Nicht-Neuschreib-Nachweis: Observer installieren, ein Zeichen tippen, `runFor(700)`, Mutationszähler per `page.evaluate` lesen und `toBe(0)` erwarten. Eingaben aus src/app/auth/strength.js ableiten (STRONG_LEN und COMMON_PASSWORDS lesen), keine Annahmen über Wörter. Den Test in auth.spec.js mit `waitReady`/`gotoReady` aus test/e2e/helpers.js starten (Boot-Race aus Quick 261228-1to). Im Server-E2E denselben Ablauf als lokale Hilfsfunktion in der Spec-Datei für `#pw-new`/`#new-password-strength` (Nutzer per `freshUser`, dann `/settings`, `booted`).
3. role=alert: Nur den Observer-Teil in die bestehende Probe-Ausfall-Schleife einfügen; vorhandene Assertions bleiben.
4. 10-HUMAN-UAT.md: `updated` auf 2026-12-28 setzen. Test 1 ergänzen um Zeile "automated:" mit Verweis auf server/test/auth/cookie.test.mjs (Produktionskonfiguration über loadConfig, mit und ohne Remember) und dem Satz, dass nur der Blick in DevTools nach dem echten Deploy bleibt (Proxy/TLS-Kette). Test 2 ergänzen um "automated:" (aria-live=polite, Textänderung beim Tippen, kein redundantes Neuschreiben; Registrierung statisch, Passwortwechsel im Server-E2E), manuelle NVDA-plus-Firefox-Prüfung bleibt. Neuer Test "### 3. Screenreader-Ansage der Fehlerzustände": expected = NVDA mit Firefox sagt Login-Fehler (INVALID_CREDENTIALS, 429 mit Wartezeit) und die Probe-Ausfall-Meldung auf /login und /signup sofort an, das Freigeben nach 429 wird nicht angesagt; "automated:" = role=alert mit Text beim Einfügen, aria-disabled-Sperre und stilles Freigeben (Server-E2E), axe; result [pending]. Summary auf total 3, pending 3 anpassen.
5. Atomar committen (deutsch, `test(261228-ivr):` und `docs(261228-ivr):`).
  </action>
  <verify>
    <automated>npm run test:server && npx playwright test --project=edge test/e2e/auth.spec.js && npm run test:e2e:server</automated>
  </verify>
  <done>Neuer Cookie-Test grün und ohne DB lauffähig; Stärke-Hinweis-Tests in Registrierung (statisch) und Passwortwechsel (Server-E2E) grün, inklusive Null-Mutationen bei gleicher Stufe; Probe-Ausfall-Alert mit Text beim Einfügen belegt; 10-HUMAN-UAT.md hat 3 Punkte mit Automatisierungs-Vermerken.</done>
</task>

<task type="auto">
  <name>Task 3: data.spec.js Export-Test untersuchen und stabilisieren, dann voller Abschlusslauf</name>
  <files>test/e2e/data.spec.js, .planning/phases/10-authentifizierung-und-querschnitt-schutz/deferred-items.md</files>
  <action>
1. Ursachenanalyse für den Test "Export: Dateiname, Inhalt ohne Zugangsdaten, Letzter Export, Toast" (data.spec.js ~Zeile 60). Zuerst lesen: src/ui/toast.js (MIN_DURATION, Verdrängung bei mehreren Toasts), den Export-Handler in src/app/data-actions.js bzw. data-settings.js (wann `[data-last-export]` und der Toast gesetzt werden, ob der Download vor oder nach dem Toast ausgelöst wird) und die lokale `guestLogin`, die NICHT `gotoReady`/`waitReady` aus helpers.js nutzt. Starke Hypothese aus dem Code: Die Toast-Assertion steht ganz am Ende nach `saveAs`, Dateilesen und JSON-Parsen; unter Last kann der Toast (MIN_DURATION) schon wieder verschwunden sein. Zweite Hypothese: Gast-Klick vor dem Boot (Muster aus Quick 261228-1to).
2. Reproduktion versuchen ohne Konfigurationsänderung: `npx playwright test --project=edge test/e2e/data.spec.js -g "Export: Dateiname" --repeat-each=40 --workers=6` (bei Speicherproblemen `--workers=3`), zusätzlich ein Lauf parallel zu einer Last (z. B. gleichzeitig `test/e2e/a11y.spec.js` im selben Aufruf). `--repeat-each` und `--workers` auf der Kommandozeile sind erlaubt; config-Dateien bleiben unverändert.
3. Stabilisieren nach Befund, ohne waitForTimeout, ohne höhere Timeouts/Retries, ohne Skip: Toast- und Letzter-Export-Assertions direkt nach dem Download (vor `saveAs` und Dateilesen) prüfen, damit sie nicht gegen die Toast-Lebensdauer laufen; `guestLogin` in data.spec.js auf die Helfer `gotoReady`/`waitReady` aus test/e2e/helpers.js umstellen. Nur so viel ändern, wie der Befund trägt. Kein App-Code, außer der Befund zeigt einen echten App-Fehler (dann in SUMMARY begründen).
4. Ehrlich dokumentieren in der SUMMARY und als Nachtrag in deferred-items.md beim Plan-10-06-Abschnitt: reproduziert ja/nein (mit Anzahl Läufe und Workern), belegte oder wahrscheinliche Ursache, Fix, Grenzen des Nachweises.
5. Abschlusslauf: `npm test` komplett (test:fast mit lint, contrast, deps, unit, server; test:e2e mit Standard-Workern; test:perf). Bricht test:e2e mit Standard-Workern (50 % = 6) wegen Arbeitsspeicher ab, das in der SUMMARY mit Fehlermeldung festhalten und `npx playwright test --project=edge --workers=3` plus anschließend `npm run test:perf` als Nachweis ausführen. Zusätzlich `npm run test:e2e:server` (Docker-Test-DB über `npm run db:test:up`). Alle Zahlen (bestanden/flaky/fehlgeschlagen/übersprungen je Suite: unit, server, statisches E2E, Server-E2E, perf; lint/contrast/deps) in eine Tabelle der SUMMARY. Prüfen und vermerken: `git diff --stat main -- playwright.config.js playwright.server.config.js` leer, `git diff main -- test | grep -c "^+.*waitForTimeout"` = 0.
6. Committen (deutsch, `test(261228-ivr):` bzw. `docs(261228-ivr):`). Nicht pushen.
  </action>
  <verify>
    <automated>npm test && npm run test:e2e:server</automated>
  </verify>
  <done>Export-Test untersucht, stabilisiert oder ehrlich als nicht reproduzierbar dokumentiert; npm test (bzw. dokumentierter Rückfall auf --workers=3) und Server-E2E grün; SUMMARY enthält Zahlentabelle; playwright-Configs unverändert; keine neuen waitForTimeout; nichts gepusht.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Server -> Browser | `Retry-After`-Header und Fehlercodes kommen vom Server bzw. einem Proxy und können beliebige Werte haben |
| Browser -> Server | Anmeldeversuche; das Rate-Limit ist serverseitig, die Sperre im Client ist nur Komfort |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-ivr-01 | Denial of Service | lockSubmit in password-toggle.js | mitigate | Retry-After wird über http-gateway nur als positive endliche Zahl übernommen; lockSubmit begrenzt auf 24 h und nutzt sonst den 30-s-Default |
| T-ivr-02 | Information Disclosure | login.js INVALID_CREDENTIALS | mitigate | Eine einzige generische Meldung (error.login), Passwortfeld wird geleert, Texte nur per textContent aus i18n |
| T-ivr-03 | Tampering | Client-Sperre umgehbar | accept | Reiner UX-Schutz; das verbindliche Limit liegt in server/middleware/rate-limit.mjs |
| T-ivr-04 | Spoofing / Session | __Host-join_session-Attribute | mitigate | Neuer Test über loadConfig sichert Secure, HttpOnly, SameSite=Lax, Path=/, kein Domain in Produktionskonfiguration |
</threat_model>

<verification>
- `npm test` grün (oder dokumentierter Speicher-Rückfall mit `--workers=3` plus `npm run test:perf`).
- `npm run test:e2e:server` grün, inklusive neuer 429-, Stärke- und Alert-Tests und axe.
- `git diff main -- playwright.config.js playwright.server.config.js` leer.
- Keine neuen `waitForTimeout`, `test.skip`, `fixme` in test/.
- deferred-items.md und 10-HUMAN-UAT.md aktualisiert.
</verification>

<success_criteria>
- UI-SPEC "Login-Fehlerzustände" ist für 401 und 429 im Code umgesetzt und per E2E belegt.
- Produktiv-Cookie-Attribute automatisiert abgesichert, UAT-Test 1 entsprechend vermerkt.
- Stärke-Hinweis und Probe-Fehler-Alerts automatisiert abgesichert, UAT um Punkt 3 erweitert.
- Export-Test untersucht und ehrlich dokumentiert.
- Volle Suite mit Zahlen in `.planning/quick/261228-ivr-offene-punkte-phase-10/261228-ivr-SUMMARY.md`.
</success_criteria>

<output>
Create `.planning/quick/261228-ivr-offene-punkte-phase-10/261228-ivr-SUMMARY.md` when done (auf Deutsch).
</output>
