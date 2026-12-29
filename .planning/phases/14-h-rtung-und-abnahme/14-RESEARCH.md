# Phase 14: Härtung und Abnahme - Research

**Researched:** 2026-12-30
**Domain:** Test-Härtung (Playwright), JS-Budget, Betrieb (Logs, Aufräumen, Hosting), ACC-07-Abnahme
**Confidence:** HIGH (Codebefunde und Reproduktionen aus dieser Sitzung); MEDIUM bei nginx-/Betriebshinweisen

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

### A. Pflichtumfang aus den UI-Reviews (WCAG 2.4.11 zuerst)
- **D-01 (Blocker 13-1):** Konto-löschen-Dialog (`src/app/account-delete-server.js`): Fehlerbox (429/5xx/Netz) und Feldfehler „falsches Passwort“ werden nach dem Einblenden in den sichtbaren Bereich oberhalb des Dialogfußes gebracht (`scrollIntoView({ block: 'nearest' })` am Dialogkörper bzw. gemeinsamer Helfer). Fokus bleibt am Passwortfeld bzw. geht bei Feldfehler aufs Feld.
- **D-02 (Blocker 13-2):** Import-Dialog (`src/app/data-settings-server.js`, `showError`): dieselbe Mechanik. Beide Fälle über EINEN gemeinsamen Helfer (z. B. in `src/ui/dialog-metrics.js` oder `notify.js`: „Element über dem Dialogfuß sichtbar machen“, berücksichtigt `scroll-padding-block-end`/echte Fußhöhe), damit alle Dialog-Fehlerboxen gleich behandelt werden.
- **D-03 (Nachweis):** E2E `dialog-small`-Muster erweitern: bei 320×568, 375×667 und 1440×900 prüft der Test, dass Fehlerbox bzw. Feldfehler vollständig sichtbar und nicht vom Fuß verdeckt sind (Messung per `getBoundingClientRect` gegen Fuß-Oberkante), Fehler per Request-Abfangen (429, 500, Netzabbruch) erzeugt.
- **D-04 (Warnungen 13, alle beheben):** Fokus beim doppelten Import aufs Dateifeld statt `body`; Import-Dialog mobil volle Breite (Regel in `styles/components/settings.css` auf `min-width: 641px` begrenzen); Vorschauzeile „Labels“ zeigt nur neue Labels (`counts.newLabels`, 13-UI-SPEC wird im 14-UI-SPEC nachgezogen); „Vorher exportieren“ nach dem Export-Toast wieder sichtbar; dekorative Icons im Task-Fuß bei 320 px ausblenden; 16 statt 32 px nach dem Hinweis im Kontakt-Konflikt-Dialog (`.dialog-notice + .dialog-body`), Spalten-Dialog nachmessen.
- **D-05 (offene Warnungen 12):** Boot-Fehler: Box und Button in einem gemeinsamen Block nach der `h1`, 8 px Abstand, nicht initialisierte Bedienelemente der Seite werden ausgeblendet bzw. `inert`. „Jetzt aktualisieren“ auf der Übersicht nur bei ausgeschalteter Automatik oder Fehlerzustand (wie auf dem Board). `server.conflict.label` nennt das Label per `{name}`. Hinweistexte mobil (38–59 % der Höhe): keine Kürzung, weil der Hinweis mobil seit Phase 13 statisch mitscrollt und keine Felder mehr verdeckt (D-21 aus Phase 13); die Texte bleiben vollständig. `--tint-remote` wird ins Kontrast-Manifest aufgenommen und als Token dokumentiert (kein Rückbau). „Eingabe beenden“ im Spalten-Dialog wird zu „Abbrechen“ (`quickAdd.close` nur dort ersetzen, eigener Schlüssel).
- **D-06 (stumme Ansagen):** Restliche `announce()`-Aufrufe, die bei offenem modalen Dialog außerhalb des Dialogs landen (Phase-12-Info, RESEARCH Open Question 2), werden auf die Dialog-Live-Region bzw. `notify` umgestellt. Researcher listet die Stellen per grep auf.

### B. Wackeltest `auth-server.spec.js:210` („Abmelden während laufender Datenanfrage“)
- **D-07:** Ursache wird belegt, nicht kaschiert: Lauf unter voller Server-E2E-Last (`npm run test:e2e:server` mit Standard-Workern bzw. `--repeat-each` mit voller Parallelität) mit Trace/Netzprotokoll, bis ein Fehlschlag reproduziert ist. Verboten: `retries`, höhere Timeouts, `test.slow`, zusätzliche feste Wartezeiten.
- **D-08 (Hypothesen für den Researcher):** (a) Die feste 500-ms-Pause im Route-Handler ist eine Timing-Annahme: unter Last verarbeitet die Seite die 401 erst nach Eintreffen der Logout-Antwort; (b) eine andere Anfrage (Poller `/api/changes`, Kontakte, Labels, Snapshot) trifft nach Sitzungsende auf 401 und löst `reason=expired` aus, weil die App das Abmelden nicht für ALLE laufenden und folgenden Anfragen als Grund kennt; (c) `heldRequest` wird nie aufgelöst, wenn `/api/tasks` unter Last vor dem Logout schon beantwortet war. Ist (b) die Ursache, ist es ein echter App-Fehler: Fix im Client (Abmelde-Zustand gilt global ab Klick, jede 401 danach ist kein Ablauf). Ist es reines Test-Timing, wird die Pause durch ein positives Signal ersetzt (z. B. Warten auf die beobachtbare Reaktion der Seite auf die 401).
- **D-09 (Nachweis):** Nach dem Fix läuft die volle Server-E2E-Suite dreimal hintereinander ohne diesen Fehlschlag; der Test selbst `--repeat-each 30` unter voller Parallelität grün. Ergebnis und Ursache in SUMMARY und MORNING-CHECKS.
- **D-10 (weitere Wackler, gleiche Regel):** `server/test/import.db.test.mjs` (feste 50-ms-Pausen, 13-IN-13; Lastfall 2000 Tasks > 5000 ms) und E2E-Negativaussagen mit `waitForTimeout` (12-IN-08) werden auf beobachtbare Signale umgestellt. Die 5-s-Grenze des Lastfalls bleibt; siehe D-24 (Sammel-Inserts).

### C. JS-Budget der Kontaktseite (47 B Reserve)
- **D-11:** Erst nachladen, dann messen: Selten genutzte Pfade der Kontaktseite (Konflikt-/Löschdialog-Logik, Verknüpft-Hinweise oder Fehlerzweige, die erst bei Interaktion gebraucht werden) per dynamischem `import()` aus dem Startpfad nehmen, nach dem Muster von `sync.js`/`poller.js`/`dialog-metrics.js` (dynamische Imports zählen laut `test/unit/budget.test.mjs` nicht). Ziel: mindestens 1 KB Reserve auf `contacts.html`, ebenso auf `settings.html` (aktuell ca. 150 B).
- **D-12:** Reicht das nicht, wird das Budget nach dem etablierten Verfahren mit Messwert angehoben (Messwert im CRLF-Checkout, auf ganze KB aufgerundet plus 1 KB) und die Begründung samt Messwert im Kommentar von `test/unit/budget.test.mjs` ergänzt. Keine stille Anhebung ohne Messwert. Die Phase-14-Fixes (D-01 bis D-06, IN-Fixes) werden vor der End-Messung eingerechnet.

### D. Log-Audit und Aufräumjobs (Erfolgskriterium 4)
- **D-13 (Log-Audit als Test):** Ein automatisierter Test belegt, dass der Server weder IPs, E-Mail-Adressen, Passwörter noch Request-Bodies protokolliert: Server-Test startet die App mit abgefangenem `console.*`/stdout/stderr, fährt Signup, Login (falsch und richtig), Import, Konto löschen, Fehler-500-Pfad und Rate-Limit durch und prüft die Ausgaben gegen Muster (IPv4/IPv6, die verwendeten E-Mails, Passwörter, Body-Fragmente). Ergänzend ein statischer Check (grep-Test), dass im Servercode kein Request-Logger (`hono/logger` o. Ä.) eingebunden ist.
- **D-14 (11-IN-04 aufnehmen):** Unerwartete 500er werden protokolliert, aber nur mit Methode, Routenmuster (nicht die konkrete URL mit IDs/Query), `err.name` und `err.code`; keine Message, kein Stack, kein Body. Der Log-Audit-Test deckt genau diesen Pfad ab.
- **D-15 (Aufräumen Änderungsprotokoll):** `change_log` erhält eine Löschfrist von **7 Tagen** (konfigurierbar per `CHANGE_LOG_RETENTION_DAYS`, Default 7, in `.env.example` und `server/config.mjs` mit Validierung). Begründung: Der Feed dient nur der Synchronisation; Clients mit älterem Cursor erhalten bereits heute ein Reset (`first`/`min(seq)` in `server/routes/changes.mjs`), Datensparsamkeit. Der Purge läuft im bestehenden Aufräum-Intervall in `server/main.mjs` neben Sitzungen, Undo und Importen. Test: Purge löscht nur ältere Einträge, ein Client mit Cursor vor der Grenze bekommt ein Reset.
- **D-16:** Datenschutzerklärung DE/EN: Satz „Es wird derzeit nicht automatisch gelöscht.“ wird durch „Einträge werden nach 7 Tagen automatisch gelöscht.“ (EN entsprechend) ersetzt; keine Platzhalter (D-17 aus Phase 13 gilt weiter). Die Aufräumfristen aller Jobs (Sitzungen nach Ablauf, Undo 24 h, Import-Idempotenz 24 h, Änderungsprotokoll 7 Tage) stehen gesammelt in `docs/hosting-headers.md` (Abschnitt Servermodus).
- **D-17:** Ein Server-Test belegt alle vier Aufräumjobs gemeinsam (abgelaufene Sitzung, abgelaufener Undo-Eintrag samt `undo_blobs`, alter Import, alter `change_log`-Eintrag werden entfernt, frische bleiben).

### E. Mehrere Browser und Zwei-Nutzer-E2E (Erfolgskriterium 3)
- **D-18:** `playwright.server.config.js` erhält bei `ALL_BROWSERS=1` zusätzlich die Projekte `firefox` und `webkit` (Muster aus `playwright.config.js`). Standardlauf bleibt Edge, damit die normale Suite nicht länger wird.
- **D-19:** Ein eigener, kompakter Zwei-Nutzer-Spec (`test/e2e-server/two-users.spec.js` o. Ä.) mit zwei Browser-Kontexten: Signup/Login beider Nutzer, A legt Task an und weist B zu, B sieht sie per Poll, B verschiebt, A sieht die Verschiebung, Versionskonflikt beim gleichzeitigen Bearbeiten mit Hinweis, Logout. Prüft explizit das Cookie: gesetzt, `HttpOnly`, `SameSite=Lax`, im Dev ohne `Secure` und ohne `__Host-`-Präfix, wird nach Logout entfernt. Dieser Spec läuft in allen drei Engines grün; zusätzlich laufen die bestehenden Server-Specs mit Konto-/Konflikt-/Import-Bezug in Firefox und WebKit einmal mit (Ergebnis dokumentiert, Engine-spezifische Abweichungen werden behoben oder begründet als Ausnahme markiert).
- **D-20:** WebKit-Besonderheit: Wenn WebKit auf `http://localhost` Cookies anders behandelt (z. B. `127.0.0.1` vs. `localhost`), wird die Base-URL für den Lauf so gewählt, dass das Verhalten dem späteren HTTPS-Betrieb entspricht, und die Abweichung dokumentiert. Kein Lockern der Cookie-Attribute für den Test.
- **D-21:** Der Task-Löschen-mit-keepalive-Fall aus Phase 11 (Seite sofort verlassen) wird im Zwei-Nutzer-Spec in allen drei Engines mitgeprüft.

### F. ACC-07-Nachweis (Erfolgskriterien 1 und 2)
- **D-22:** axe-Matrix: alle neuen Zustände (Registrierungs-Code, Login-Sperre 429, Sitzungsablauf-Hinweis, Banner offline/Server/Rate, Konflikt-Hinweise in Task-, Kontakt-, Labels-, Spalten-Dialog, Import-Vorschau, Import-Ergebnis und -Fehler, Konto löschen mit Fehler, Verknüpft-Hinweise, Boot-Fehler) jeweils in DE und EN sowie Hell und Dunkel; vorhandene Muster aus `data-a11y`/`a11y`-Specs wiederverwenden, kein Ad-hoc-Neubau. Tags `wcag2a, wcag2aa, wcag21aa, wcag22aa`.
- **D-23:** Kontrast: alle in Phase 10–14 neu eingeführten Farbpaare (u. a. `--tint-remote`, Banner, Hinweis-Töne, Verknüpft-Badge) stehen im Kontrast-Manifest (`npm run contrast`) für beide Themes. i18n: Test „identische Schlüsselmengen DE/EN“ besteht; zusätzlich prüft ein Test, dass keine Schlüssel aus Phase 10–14 in EN den DE-Text unverändert tragen (Stichwort fehlende Übersetzung), mit expliziter Ausnahmeliste für gleichlautende Wörter. 13-IN-05 (Import-Vorschau folgt Sprachwechsel) wird behoben (WCAG 3.1.2).

### G. Gesichtete IN-Befunde (nach Nutzen)
- **D-24 (beheben, Robustheit/Korrektheit):**
  - 11: IN-01 (Undo-Restore zählt `UPLOAD_MAX_PER_TASK`), IN-02 (Move ohne `version` → 422), IN-03 (done-column ohne `id` → 422), IN-04 (siehe D-14), IN-05 (fremder Entwurf nach Login mit anderem Konto verwerfen), IN-08 (`pendingId` im Sitzungsentwurf), IN-10 (eigene Anlage nicht als „E-Mail vergeben“), IN-11 (`createOnce` legt fremd gelöschten Task nicht neu an).
  - 12: IN-01 (kein doppeltes Neuladen), IN-02 („Jetzt aktualisieren“ endet nicht still), IN-03 (neue Retry-After-Zeit erreicht Banner), IN-04 (Jitter im Backoff), IN-06 (Ansage-FIFO statt Verdrängen), IN-07 (`pendingId` per `isUuid`), IN-08 (siehe D-10), IN-09 (später Erfolgs-Toast nennt Titel, `task.savedLate`), IN-10 (Kontakt-Meldungen mit Sitzungsprüfung), IN-11 (Snapshot nach `wrote`), IN-12 (Öffnungs-Token `openSeq`), IN-13 (gesperrte Checkbox mit `aria-disabled`), IN-14 (später Fehler bei gelöschter Aufgabe → `server.gone.task`).
  - 13: IN-01 (Generationsprüfung), IN-02 (`PATCH me` → 401 statt 500), IN-03 (angezeigte Version für „Trotzdem löschen“), IN-04 (Folgemigration `0010`: Namenslänge der Kontakte nach UTF-16 kürzen), IN-05 (siehe D-23), IN-06 (eigene Meldung für zu großen Einzelanhang), IN-07 (`primary key (user_id, id)` in Migration `0010`, Meldung nennt das 24-h-Fenster), IN-08 (Namensspiegelung nur bei `name` im Patch), IN-09 (`CONTACT_LINKED` beim Speichern mit eigener Meldung), IN-10 (`exceedsImportLimits` per Probelauf der Parse-Prüfungen), IN-11 (Kontoname in der laufenden Seite aktualisieren), IN-13 (siehe D-10).
  - Import-Sammel-Inserts (13-08-Übertrag): Import schreibt per Sammel-Insert je Tabelle innerhalb der bestehenden Transaktion, damit der Schreib-Lock kürzer gehalten wird und der Lastfall (2000 Tasks) die 5-s-Grenze sicher einhält. Semantik (alles oder nichts, Remap, Idempotenz) bleibt unverändert, bestehende Import-Tests sind das Netz.
- **D-25 (bewusst nicht beheben, dokumentiert):** 11-IN-06 (Undo-Kopie der Anhangs-Bytes bei jeder Task-Löschung: nötig für UI-Undo, Speicher wird nach 24 h freigegeben); 12-IN-05 (Feed hängt am globalen Schreib-Lock, Cursor < 10^9: Abhängigkeit wird in `server/routes/changes.mjs` kommentiert und per vorhandenem Test belegt, `bigint`-Umstellung nicht nötig bei 7-Tage-Frist und Teamgröße); 13-IN-12 (Insider blockiert Import-Slots: nur angemeldete Teammitglieder, Folge nur Nichtverfügbarkeit). Alle drei als „akzeptiert“ in MORNING-CHECKS.

### H. Rechtstexte: externe Links
- **D-26:** Erlaubt bleiben genau zwei externe Ziele: Verweis-Impressum `https://enver-shala.de/legalnotice` und die Aufsichtsbehörde (LfDI Baden-Württemberg, `www.baden-wuerttemberg.datenschutz.de`, Beschwerderecht nach Art. 77 DSGVO, Information nach Art. 13 Abs. 2 lit. d DSGVO). Beide sind reine Links (`<a href>`), keine geladenen Ressourcen; die Regel in `tools/check-deps.mjs` und `test/unit/html-rules.test.mjs` bleibt eng (genaue Adressen).
- **D-27 (Empfehlung BGG-Schlichtungsstelle):** Die Schlichtungsstelle nach § 16 BGG ist für Streitigkeiten mit **öffentlichen Stellen des Bundes** zuständig; eine private, nicht kommerzielle Portfolio-Seite ist keine öffentliche Stelle, und BITV 2.0 bzw. die Pflicht zur Barrierefreiheitserklärung gelten für sie nicht verbindlich (das BFSG greift erst bei Dienstleistungen gegenüber Verbrauchern im geschäftlichen Verkehr). Die Nennung ist deshalb sachlich irreführend. **Empfehlung und Entscheidung:** Abschnitt „Schlichtungsverfahren“ in `accessibility.de.html`/`accessibility.en.html` entfernen (inkl. Inhaltsverzeichnis-Eintrag), stattdessen ein Satz, dass die Erklärung freiwillig nach dem Vorbild der BITV 2.0 erstellt wurde und Rückmeldungen über den Kontakt im Impressum gehen. Die URL `www.schlichtungsstelle-bgg.de` fällt aus der Link-Ausnahme heraus. Juristische Bestätigung als Punkt in MORNING-CHECKS (kein Platzhalter im Text, D-17/D-20 aus Phase 13).

### I. Hosting-Doku (Erfolgskriterium 5)
- **D-28:** `docs/hosting-headers.md` wird in zwei klar getrennte Betriebsarten gegliedert, ohne persönliche Daten (Domain-Platzhalter `[DOMAIN]` im allgemeinen Teil; die bereits dokumentierte Subdomain bleibt nur in `docs/deploy-allinkl.md`):
  1. **Statischer Release (heute, All-Inkl):** beschreibt exakt, was `scripts/build-release.mjs` und `scripts/htaccess.template` erzeugen (Header, CSP aus `tools/csp.mjs`, Caching wie tatsächlich ausgeliefert, ungehashte Dateien ohne `immutable`, Sprachaushandlung), verweist für Ablauf und Prüfliste auf `docs/deploy-allinkl.md`. Ein Test (Muster: bestehender CSP-Vergleich) prüft, dass die in der Doku genannten Header mit `scripts/htaccess.template` übereinstimmen.
  2. **Servermodus (später, VPS):** Node-Server (`server/main.mjs`) hinter Reverse-Proxy (nginx als Hauptbeispiel, Caddy kurz), TLS am Proxy, `COOKIE_SECURE=true` (dann `__Host-`-Präfix), `TRUST_PROXY=true` nur hinter dem eigenen Proxy (X-Forwarded-For/-Host, Bedeutung für Rate-Limit und CSRF), Proxy-Access-Log ohne IP (eigenes `log_format` ohne `$remote_addr` oder `access_log off`), Body-Größen passend zu Import- und Upload-Limits, Timeouts passend zum Import-Lesezeitlimit (240 s), Cache-Regeln (`/api` `no-store` vom Server, statische Assets wie im Release), systemd-Unit mit eigenem Nutzer, `npm run migrate` beim Deploy, Postgres nur lokal gebunden, Umgebungsvariablen-Liste mit Verweis auf `.env.example`, Aufräumfristen (D-16), **Backup per `pg_dump`** (täglich `-Fc`, Rotation, verschlüsselt außerhalb des Servers, Wiederherstellung regelmäßig testen per `pg_restore` in eine Wegwerf-DB, Hinweis: gelöschte Konten bleiben bis zum Ablauf der Rotation in Sicherungen – passt zur Aussage in der Datenschutzerklärung).
- **D-29:** `docs/deploy-allinkl.md` bleibt der Leitfaden für den statischen Release; er erhält nur einen Verweis auf den Servermodus-Abschnitt. Keine Betreiberdaten, keine Zugangsdaten, keine Server-IPs in der Doku.

### J. Abschluss und Nachweise
- **D-30:** Letzter Plan: volle Suite (`npm test`, `npm run test:server` mit DB, `npm run test:e2e:server`), `ALL_BROWSERS=1`-Lauf des Zwei-Nutzer-Specs, End-Budget, `npm run release` plus `release.test.mjs`, VALIDATION, MORNING-CHECKS (Abnahme Phase 14 mit Handprüfungen: Screenreader, echtes Safari/iOS, Touch, juristische Punkte), danach ist der Milestone v2.0 bereit für `gsd-audit-milestone`.

### Claude's Discretion

- Aufteilung in Pläne und Wellen, Dateinamen neuer Specs/Helfer, genaue Form des gemeinsamen „über dem Fuß sichtbar machen“-Helfers.
- Wahl der nachzuladenden Module für das Budget (D-11), solange der Startpfad funktional gleich bleibt.
- Genaue Musterliste im Log-Audit-Test (D-13), solange IPs, E-Mails, Passwörter und Bodies abgedeckt sind.
- Ob die Cross-Browser-Läufe der übrigen Server-Specs in den Standard-Release-Check aufgenommen werden (Empfehlung: nein, nur dokumentierter Einmallauf; Laufzeit).

### Deferred Ideas (OUT OF SCOPE)

- Echtes Deployment des Servermodus auf einem VPS, Passwort-Reset per Mail (API-04) – späterer Milestone.
- Aktivitätsprotokoll pro Task (API-05) – späterer Milestone.
- Release aus dem esbuild-Bundle statt ungebündelter Quellen (Lighthouse) – optional, nicht Teil von ACC-07.
- Strengeres Limit für Import-Uploads am Zeitlimit (13-IN-12) – nur bei realem Missbrauch.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ACC-07 | Alle neuen Oberflächen (Registrierungs-Code, Konto, Konflikt- und Fehlermeldungen, Import-Vorschau) sind DE/EN übersetzt, in beiden Themes kontrastgeprüft und axe-frei | Kontrast-Manifest ist vollständig (734 Prüfungen AA), i18n-Test braucht nur eine Ausnahmeliste, axe-Muster aus `data-a11y.spec.js` wiederverwendbar (Abschnitt 6); Überträge aus den Reviews (Abschnitt 7) |
</phase_requirements>

## Summary

Der Wackeltest ist aufgeklärt und deterministisch reproduziert. Es ist ein Testfehler (Hypothese (c) aus D-08), kein App-Fehler: Der Test klickt "Abmelden", während die Übersicht noch bootet. Unter Last bekommt dann nicht `/api/tasks`, sondern die frühere Anfrage `/api/meta/seeded` die 401. Diese bleibt absichtlich offen, `/api/tasks` wird nie gesendet, `heldRequest` wird nie aufgelöst, der Route-Handler hängt und die Logout-Antwort erreicht die Seite nie. Der Fix liegt allein im Test und ist unter Last mit 40/40 grün belegt.

Das JS-Budget lässt sich ohne dynamisches Nachladen lösen: `memory-engine.js` (1880 B gzip) liegt im Startgraphen jeder Seite, wird aber nur von Tests benutzt. Der Kontrast ist bereits vollständig. Beim Log-Audit gibt es zwei Befunde außerhalb des App-Codes: PostgreSQL schreibt bei Unique-Verletzungen die E-Mail ins Server-Log (in der Test-DB 328 Zeilen nachgewiesen), und nginx schreibt Client-IPs ins `error_log`. Beides gehört in die Hosting-Doku.

Von den IN-Befunden aus Phase 11 sind sechs bereits behoben (IN-02, IN-03, IN-05, IN-08, IN-10, IN-11); offen sind IN-01 und IN-04. Ein Probelauf vorhandener Server-Specs in Firefox und WebKit zeigt wenige, testseitige Abweichungen. Wichtig für D-18: Alle Projekte eines Playwright-Laufs teilen sich eine Server-DB.

**Primary recommendation:** Zuerst Wackeltest-Fix und Budget-Entlastung (Welle 1), dann die UI-/Server-Fixes nach Dateigruppen getrennt, zuletzt Browser-Matrix, axe-Matrix und Gesamtabnahme.

## Wichtig vor der Ausführung

Auf den Ports 4174/4175 läuft noch ein verwaister `node tools/e2e-server.mjs` (PID 5392, gestartet 2026-12-29 23:02, vor dieser Recherche, nicht von ihr; seine Wegwerf-DBs sind schon gelöscht). Wegen `reuseExistingServer: false` scheitert `npm run test:e2e:server`, solange er läuft. Er muss vor der Ausführung beendet werden (erst prüfen, ob er noch derselbe ist).

## Project Constraints (from CLAUDE.md)

- Vanilla HTML/CSS/ES-Module, keine Laufzeit-Abhängigkeiten im Frontend; Build nur wenn unvermeidbar.
- WCAG 2.2 AA / BITV: Kontraste, Fokus sichtbar und nicht verdeckt, Tastatur, Zielgrößen mindestens 24 px, Screenreader-Ansagen, `prefers-reduced-motion`.
- DSGVO: keine Drittanbieter-Requests, Assets selbst gehostet, Datensparsamkeit, Hosting EU/DE.
- DE (Standard) und EN, eigene i18n ohne Bibliothek.
- JSDoc plus `// @ts-check`, `node:test`, Playwright, axe.
- Dateiänderungen nur über GSD-Workflows.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Dialog-Fehler sichtbar, Ansagen, Boot-Fehler | Browser | — | reine UI |
| Log-Audit, 500er-Protokoll | API/Backend | Proxy, Datenbank (Doku) | App-Code testbar, Proxy/DB nur per Konfiguration |
| Aufräumjobs | API/Backend | Datenbank | Intervall in `server/main.mjs` |
| Import-Sammel-Insert, Migration 0010 | Datenbank | API | Transaktion in PgEngine |
| Caching, Header, TLS | Reverse Proxy / Static | — | heute `.htaccess`, später nginx |

## Standard Stack

Keine neuen Pakete. Vorhanden und geprüft: Node v26.1.0, Playwright 1.66.1 (installiert: `firefox-1589`, `webkit-2413`; Edge über `channel: 'msedge'`), Hono 5.0.5, `postgres` 4.3.0, `@hono/node-server` 2.2.0 [VERIFIED: lokale Installation]. Test-Postgres läuft auf `127.0.0.1:55433`.

## Package Legitimacy Audit

Entfällt: Die Phase installiert keine externen Pakete.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Docker + Test-Postgres | Server-Tests, Server-E2E | ja | Container healthy, Port 55433 | — |
| Edge | Standard-E2E | ja | System | — |
| Playwright Firefox / WebKit | D-18, D-19 | ja | 1589 / 2413 | — |
| echtes Safari/iOS, Screenreader | Handprüfung | nein | — | MORNING-CHECKS |

## 1. Wackeltest `auth-server.spec.js:210`

### Belegte Ursache

Ablauf im Code:

1. `boot-page.js:130-131` ruft `renderShell()` und macht die Seite sichtbar, **bevor** `onReady` läuft (`boot-page.js:140`). Ab hier ist "Abmelden" klickbar.
2. `onReady` der Übersicht öffnet erst das Repository: `open-for-account.js:20` wartet auf `repo.meta.get('seeded')`, erst danach folgen `primeSync` und `tasks.list()`.
3. Der Test klickt direkt nach `p.goto('/dashboard')` (`auth-server.spec.js:227` ff.), ohne auf irgendeinen Zustand zu warten.
4. `shell.js:62` setzt `holdSessionExpiry()`, der Logout geht raus. Der Route-Handler führt `route.fetch()` aus (Sitzung serverseitig weg, Cookie im Kontext gelöscht).
5. Ist `meta/seeded` noch unterwegs, bekommt es 401. `http-client.js:73` gibt ein nie aufgelöstes Promise zurück; der Boot bleibt stehen.
6. `/api/tasks` wird nie gesendet, `await heldRequest` (`auth-server.spec.js:221`) hängt, `route.fulfill` läuft nie, die Seite bleibt auf `/dashboard`.

### Nachweise (Kopie der Spec im Scratchpad, eigene Ports 4274/4275, Repo unverändert)

| Lauf | Ergebnis |
|------|----------|
| Original, `meta/**` künstlich um 1,5 s verzögert | schlägt sicher fehl; Netzprotokoll: `REQ meta/seeded`, `REQ logout`, `401 meta/seeded`, nie `/api/tasks` |
| Original, 24 Worker, 120 Wiederholungen | 88 rot, 32 grün; 61 Fehlschläge mit "Received .../dashboard" (Rest: Überlast beim Signup) |
| Original, 4 Worker plus 12 CPU-Last-Prozesse | 5 Fehlschläge mit derselben Signatur (Lauf nach 250 s abgebrochen) |
| Gehärtet, 4 Worker plus 12 CPU-Last-Prozesse, 40x | 40/40 grün |
| Gehärtet mit verzögertem `meta`, 8x | 8/8 grün |
| Gehärtet, `holdSessionExpiry` per Route ausgebaut (Gegenprobe) | rot mit `reason=expired`: der Test erkennt die Regression weiterhin |

Die Signatur entspricht dem dokumentierten Fehlschlag ("Seite blieb auf `/dashboard`"). (a) ist nicht die Ursache; (b) ist widerlegt: `shell.js` und `session-expiry.js` halten jede 401 zurück, und `reason=expired` tritt im Original nie auf.

### Konkreter Fix (nur Test)

```js
// vor goto: meldet, dass die Seite eine 401 verarbeitet hat (Makrotask nach der Fortsetzung des Clients)
await p.addInitScript(() => {
  const original = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const response = await original(...args);
    if (response.status === 401) setTimeout(() => { window.__saw401 = true; });
    return response;
  };
});
// ...
await p.goto('/dashboard');
await heldRequest;                       // erst klicken, wenn /api/tasks wirklich unterwegs ist
await p.locator('[popovertarget="user-menu"]').click();
// im Logout-Handler statt der 500-ms-Pause (Zeile 224):
await p.waitForFunction(() => window.__saw401 === true);
```

Keine App-Änderung: Im echten Betrieb kommt die Logout-Antwort unabhängig von der hängenden Anfrage an und `shell.js` wechselt nach `/login`.

### Hinweis zu D-09

`tools/e2e-server.mjs:22` hebt `inflightIp` nicht an (Standard 4 gleichzeitige Passwort-Ableitungen je IP). Bei mehr als vier parallelen Signups antwortet der Server mit 503 BUSY; die Fehlschläge auf `/signup` bei 24 Workern passen dazu (Schluss aus Code und Signatur). Für den Nachweis `--repeat-each 30` entweder `inflightIp: 100` in die E2E-Limits aufnehmen (empfohlen) oder mit `--workers=4` laufen. Die volle Suite läuft laut Konfiguration mit `workers: 1`; "Standard-Worker" bedeutet dort seriell.

## 2. JS-Budget

### Messverfahren (`test/unit/budget.test.mjs`)

- Summe der einzeln gzip-komprimierten Dateien im statischen Graphen: `<script src>` plus statische `import`/`export from` (Regex `STATIC_IMPORT_RE`); `import()` zählt nicht.
- Gemessen werden die Dateibytes auf der Platte, also im CRLF-Checkout. `BUDGET_DUMP=1` gibt die Werte aus.

| Seite | gemessen (B gzip) | Budget | Reserve |
|-------|------------------|--------|---------|
| contacts.html | 77777 | 76 KB = 77824 | 47 |
| settings.html | 61288 | 60 KB = 61440 | 152 |

### Kandidaten (empfohlene Reihenfolge)

| Maßnahme | Ersparnis | Wirkung |
|----------|-----------|---------|
| `memory-engine.js` aus dem Startgraphen: `createMemoryRepository` (`src/data/index.js:14`) und `createMemoryRegistry` (`src/app/auth/registry.js:89`) werden in `src/` von niemandem aufgerufen. In eigene Module oder einen Testhelfer verschieben | ca. 1,9 KB (Dateigröße 1880 B) | alle Seiten; beide Zielseiten danach über 1 KB Reserve |
| Nur contacts: `saveFailed`/`reapply`/`loadCurrent` (`contacts/controller.js`) in ein per `import()` geladenes Modul | ca. 620 B (Probemessung) | Puffer für Phase-14-Zuwachs |
| Weitere Reserve: `openConflict` ca. 310 B, `restoreDraft` ca. 340 B | | nur bei Bedarf |

Anzupassen sind die Testimporte (`createMemoryRepository` in rund zehn Unit-Tests einschließlich `data-dom-free.test.mjs`, `createMemoryRegistry` in `auth-gateway.test.mjs`). Der Zuwachs durch die Fixes (Announcer, Boot-Block, `CONTACT_LINKED`, späte Toasts) wird auf 0,7 bis 1 KB geschätzt [ASSUMED]; deshalb nach den Fixes erneut messen. D-12 (Anhebung) wird voraussichtlich nicht gebraucht.

## 3. Log-Audit

### Ausgabestellen

| Stelle | Inhalt |
|--------|--------|
| `server/main.mjs:87,94,98-101,114,128-135` | Konfigurationswarnungen, Migrationszahl, feste Fehlertexte, Host/Port, `name`/`code` |
| `server/db/migrate-cli.mjs:13-29` | dito; `err.message` nur bei `MigrationError` |
| `server/db/pool.mjs:8` | `onnotice` unterdrückt |
| `server/middleware/errors.mjs:13-18` | protokolliert heute nichts (11-IN-04) |
| `@hono/node-server` `dist/index.mjs:894-896` | `console.info` bei Abbruch, sonst `console.error(e)` mit vollem Fehlerobjekt (Antwort-Stream) [VERIFIED: node_modules] |
| `src/data/*` (Server nutzt es) | nur `poller.js` (Client) |

Kein Request-Logger im Servercode.

### 500er-Protokoll (D-14)

```js
import { routePath } from 'hono/route';
// in onError, nach errorToWire:
if (status === 500) console.error(`500 ${c.req.method} ${routePath(c, -1)} ${err?.name ?? ''} ${err?.code ?? ''}`.trim());
```

`routePath(c, -1)` liefert das Muster der Route (`/api/tasks/:id`), auch wenn die Middleware wirft; `routePath(c)` allein ergäbe dann `/api/*` [VERIFIED: in dieser Sitzung ausgeführt]. `c.req.routePath` nicht verwenden. `err.code` bei Repository-Fehlern ist der Wire-Code; für die Diagnose zusätzlich `err.cause?.code` (SQLSTATE) ausgeben ist unbedenklich, liegt aber über D-14 ("nur err.name und err.code"), also weglassen oder bewusst entscheiden. `check-deps` erlaubt `hono/...`-Unterpfade.

### Testaufbau (D-13)

- Echten Server starten: `createCombinedServer({ app })` auf Port 0, Anfragen per `fetch` (so laufen `getConnInfo` und der node-server-Fehlerpfad mit; `makeApiApp` überschreibt `getIp` und ist dafür ungeeignet).
- Abfangen: `console.log/info/warn/error/debug` **und** `process.stdout.write`/`process.stderr.write` ersetzen, in `finally` zurücksetzen. Unter `node --test` gehen auch Reporter-Daten über stdout, deshalb nur während der Anfragen abfangen und alles Gesammelte prüfen, ohne Runner-Ausgaben zu erwarten.
- 500 erzwingen ohne Produktivcode zu ändern: `createApp({ hasher })` mit `verifyPassword`, der `new Error('geheim <E-Mail> <Passwort>')` wirft (Login), oder `store`, dessen `lookup` wirft.
- Muster: verwendete E-Mails, Passwörter, Registrierungscode, Body-Fragmente, `\b\d{1,3}(\.\d{1,3}){3}\b` (die Start-URL mit `127.0.0.1` wird nicht mitgeschnitten, wenn `start()` nicht benutzt wird), IPv6 (`::1`, `::ffff:`, Hextet-Ketten).
- Gegenprobe im Test: Die 500-Zeile ist vorhanden (sonst beweist leere Ausgabe nichts).
- Statischer Check: `server/**` ohne `hono/logger` und `logger(`.

## 4. Aufräumjobs

Ist-Stand `server/main.mjs:96-106`: Sitzungen (`store.purgeExpired()`, `sessions.mjs`), Undo (`purgeUndo`, `undo-store.mjs`), Importe (Inline-SQL), stündlich plus beim Start. `change_log` fehlt.

Empfehlung: `server/db/purge.mjs` mit `purgeImports(sql)`, `purgeChangeLog(sql, days)` und `runPurge({ sql, store, config })` (Fehler je Job abgefangen, feste Texte); `main.mjs` ruft nur noch `runPurge`. D-17 testet dann `runPurge` direkt.

### Falle: komplett geleertes Protokoll

`changes.mjs` (`readFeed`) bildet den Cursor aus `max(seq)` und `first` aus `min(seq)`; `entities.mjs` (`readSnapshot`) bildet ihn ebenso. Löscht der Purge nach 7 ruhigen Tagen alle Zeilen, fällt der Cursor auf 0: Jeder Client mit altem Cursor bekommt ein unnötiges Reset, und ein danach frisch geladener Client (Cursor 0) bekommt beim ersten neuen Eintrag ein weiteres Reset (`since < first - 1`). Kein Datenverlust, aber vermeidbar. Empfehlung: in Migration 0010 eine einzeilige Tabelle `change_log_floor(seq bigint)`; der Purge setzt sie in derselben Transaktion auf das höchste gelöschte `seq`; beide Abfragen nutzen `coalesce(max(seq), floor)` und `coalesce(min(seq), floor + 1)`. Die Alternative "neueste Zeile behalten" widerspricht dem Datenschutzsatz "nach 7 Tagen gelöscht". `resetDb` (`server/test/helpers/pg-repo.mjs`) muss den Boden mit zurücksetzen.

`CHANGE_LOG_RETENTION_DAYS`: in `config.mjs` `DEFAULTS` plus `int(..., 1, 365)`, `.env.example`, `config.test.mjs`. Purge: `delete from change_log where at < now() - make_interval(days => ${days})`. Ein Index auf `at` ist bei Teamgröße nicht nötig [ASSUMED].

## 5. Browser-Matrix

- `playwright.server.config.js` hat nur `edge`; Muster für `ALL_BROWSERS=1` steht in `playwright.config.js:5-10`.
- Cookie (`server/auth/cookie.mjs`): ohne `COOKIE_SECURE` kein `Secure`, kein `__Host-`; `HttpOnly`, `Lax`, `Path=/`. In Firefox und WebKit auf `http://127.0.0.1:…` bestanden die Cookie-Tests (`httpOnly`, `sameSite: 'Lax'`, 401 nach Logout). D-20 erfordert keine andere Base-URL. CSRF: `Sec-Fetch-Site` entscheidet, Fallback Origin/Host (`csrf.mjs`).

### Probelauf dieser Recherche

| Engine | Specs | Ergebnis |
|--------|-------|----------|
| Firefox | auth-server, account, account-delete, shared-board, session-expiry | ein Fehler "page.goto: Page crashed" (shared-board, einmalig, Engine-Absturz); Lauf am Ende durch das Zeitlimit der Shell beendet |
| Firefox | conflict, data-server, move-conflict, shared-board | keine Fehler |
| WebKit | auth-server, account, account-delete, shared-board, session-expiry | 45 grün, 1 rot (`auth-server.spec.js` 429-Test: `toBeFocused` nach Mausklick), 3 nicht gelaufen |
| WebKit | data-server, move-conflict, shared-board | `data-server.spec.js:189` rot (`toBeFocused` nach Mausklick auf "Daten hinzufügen"); move-conflict 5/5 und shared-board 8/8 einzeln grün |

Nicht geprüft: mode, sync*, dialog-small, data-a11y, contract.

**Beide WebKit-Fehler sind testseitig:** WebKit fokussiert Buttons beim Mausklick nicht. Fix: vor dem Klick `focus()` oder per Tastatur auslösen. Für 14-UI-SPEC §1 ("Fokus bleibt auf Daten hinzufügen") heißt das: In Safari liegt der Fokus nach Mausklick nicht auf dem Knopf; E2E per Tastatur auslösen.

**Falle für D-18:** Der `webServer` und seine DB werden von allen Projekten eines Laufs geteilt. Specs mit festen Namen und Annahmen über ein frisches Board scheitern dann im zweiten Browser (beobachtet: doppelter Kontakt "Gustav Geteilt", fehlende Standard-Labels nach vorherigem data-server). Deshalb je Engine ein eigener Aufruf:

```bash
ALL_BROWSERS=1 npx playwright test -c playwright.server.config.js --project=firefox
ALL_BROWSERS=1 npx playwright test -c playwright.server.config.js --project=webkit
```

`npm run test:e2e:server` (Zeile 20 der `package.json`) hat kein `--project`; damit der Standardlauf Edge bleibt, genügt das `ALL_BROWSERS`-Gate. Der Zwei-Nutzer-Spec (D-19) nutzt `newUserContext`, `apiAs`, `triggerPoll` aus `test/e2e-server/helpers.js`, eigene eindeutige Titel und `baseURL` aus der Konfiguration. D-21 (keepalive beim Verlassen) ist in keiner Engine geprüft.

## 6. axe, Kontrast, i18n

- **Kontrast:** `npm run contrast` meldet "734 Prüfungen, alle AA". Alle Paare aus 14-UI-SPEC stehen bereits in `tools/contrast-pairs.mjs` (u. a. `card-remote` für `text`/`muted`, `accent` auf `card-remote`/`col`/`solid`, `urgent` auf `dialog`, `muted` auf `note` und Glas). D-23 ist voraussichtlich nur Nachweis plus Token-Dokumentation.
- **i18n:** `test/unit/i18n.test.mjs` prüft Schlüsselmengen und Platzhalter. Neu: "DE === EN" nur mit Ausnahmeliste. Heute gibt es 32 identische Werte, alle gleichlautende Wörter oder Eigennamen (`app.name`, `lang.*`, `sg.*`, `nav.board`, `board.title`, `label.default.*`, `label.color.cyan/orange`, `dashboard.column`, `filter.activeCount`, `data.server.preview.labels` u. a.). Ein Test über alle Schlüssel mit fester Liste ist einfacher als eine Phasenzuordnung.
- **axe:** `test/e2e-server/data-a11y.spec.js` liefert `TAGS`, `scan()` (beendet Animationen vorher), Theme/Sprache per `localStorage` (`join.theme`, `join.lang`). Es deckt Dialoge nur in hell/DE und dunkel/EN ab (`DIALOG_COMBOS`); D-22 verlangt alle vier. `scan()` nach `helpers.js` ziehen und die Matrix über Zustände × 4 Kombinationen führen. Zustände per `page.route` erzeugen (429, 500, `abort`) wie in `auth-server.spec.js` (`mock429`) und `sync-errors.spec.js`. Beim Konto-Löschen je Kombination nur ein echter Fehlversuch oder 403 mocken (Login-Limit).
- **Dialog-Messung (D-03):** Muster in `test/e2e-server/dialog-small.spec.js` (Viewports 320×568, 375×667).
- **Ansagen (D-06):** 27 Stellen in 19 E2E-Dateien beziehen sich auf `#announcer`. Nach der Umleitung in den Dialog muss die ganze statische und Server-E2E-Suite laufen.

## 7. IN-Befunde aus D-24

Aufwand: S (bis ca. 15 Zeilen plus Test), M (mehrere Dateien), erledigt = im Code vorhanden (Test prüfen, sonst ergänzen).

| Befund | Fundstelle | Stand | Aufwand |
|--------|-----------|-------|---------|
| 11-IN-01 Restore zählt Upload-Limit | `server/routes/entities.mjs` `restoreWithUndo` (`inTx` ohne Zählung) | offen | M |
| 11-IN-02 Move ohne `version` | `entities.mjs`, Move-Routen werfen `required` | erledigt | — |
| 11-IN-03 done-column ohne `id` | `entities.mjs` `!isUuid(id)` | erledigt | — |
| 11-IN-04 500er-Log | `middleware/errors.mjs:13-18` | offen | S |
| 11-IN-05 fremder Entwurf | `session-expiry.js` `discardForeignDraft`, `pages/login.js` | erledigt | — |
| 11-IN-08 `pendingId` | `task/dialog.js`, `contacts/controller.js` (Provider und Restore) | erledigt (Rest: 12-IN-07) | — |
| 11-IN-10 E-Mail vergeben | `contacts/controller.js` `own = [target, pendingId, previousPendingId]` | erledigt | — |
| 11-IN-11 `createOnce` | `data/create-once.js` `asGone`, `dialog.js` `reportGoneCreate` | erledigt | — |
| 12-IN-01 doppeltes Neuladen | `app/sync.js:154,249` | offen | M |
| 12-IN-02 stilles Ende | `app/sync.js:231` | offen | S |
| 12-IN-03 neue Retry-After | `app/sync.js:63` | offen | S |
| 12-IN-04 Jitter | `data/poller.js:151` (Tests mit festem `random` prüfen) | offen | S |
| 12-IN-06 Ansage-FIFO | `ui/announcer.js` (`queued`, ein Platz) | offen | S |
| 12-IN-07 `isUuid` | `task/dialog.js:283` | offen | S |
| 12-IN-08 feste Wartezeiten | 18× `waitForTimeout` in `sync.spec.js` (4), `sync-busy.spec.js` (4), `sync-errors.spec.js` (10) | offen | M |
| 12-IN-09 später Erfolg | `task/dialog.js` `persist` (`task.saved`), `contacts/controller.js` `runSave` | offen | S/M |
| 12-IN-10 Sitzungsprüfung | `contacts/controller.js` `loadCurrent`, `catch` in `saveFailed` | offen | S |
| 12-IN-11 `wrote`-Zweig | `task/dialog.js` `persist`/`catch` | offen | S |
| 12-IN-12 Öffnungs-Token | `task/dialog.js:217-233` (`openTask`), `openCreate`, `restoreDraft` | offen | M |
| 12-IN-13 Checkbox | `ui/busy.js` `isTextField` | offen | S |
| 12-IN-14 gelöschte Aufgabe | `task/dialog.js:420-424` `reportLate` | offen | S |
| 13-IN-01 Generationsprüfung | `data-settings-server.js` `onFileChosen` (nach `await import`) | offen | S |
| 13-IN-02 `PATCH me` 500 | `routes/auth.mjs:223-224` | offen | S |
| 13-IN-03 angezeigte Version | `contacts/controller.js:574` | offen | S |
| 13-IN-04 Namenslänge | Migration `0010` | offen | M |
| 13-IN-05 Sprachwechsel Vorschau | `data-settings-server.js` `previewNodes` | offen | M |
| 13-IN-06 Anhang zu groß | `routes/import.mjs` `checkAttachments`, `submitErrorKey`, `export.js` | offen | M |
| 13-IN-07 PK `(user_id, id)` | Migration `0010`; Text `data.server.import.error.duplicate` | offen | S |
| 13-IN-08 Namensspiegelung | `entities.mjs` `syncLinkedAccount` | offen | S |
| 13-IN-09 `CONTACT_LINKED` | `contacts/controller.js` `saveFailed` (`reason 'linked'`) | offen | M |
| 13-IN-10 `exceedsImportLimits` | `data/export.js:126` | offen | M |
| 13-IN-11 Name in Kopfzeile | `contacts/controller.js` `runSave`, `app/shell.js` `paint` | offen | S |
| 13-IN-13 50-ms-Pausen | `server/test/import.db.test.mjs:251,282,299` | offen | S (auf `limiter.inflightSize > 0` pollen) |

### Migration 0010

```sql
alter table imports drop constraint imports_pkey;
alter table imports add primary key (user_id, id);
-- UTF-16-Länge = Codepoints + Zeichen oberhalb der BMP; zeichenweise kürzen, bis <= 80 (LIMITS.contactName)
```

Postgres kennt keine UTF-16-Länge; eine plpgsql-Schleife oder temporäre Funktion zählt `ascii(zeichen) > 65535` doppelt und kürzt mit `left()`. Dabei `version = version + 1` und `updated_at` setzen, damit offene Clients die Änderung sehen. `on conflict do nothing` in `import.mjs` bleibt gültig. Testmuster: `server/test/migrate-account-contact.db.test.mjs`; `migrate-files.test.mjs` prüft die Nummerierung. Optional hier auch `change_log_floor`.

### Sammel-Insert (D-24)

Ansatz: in `pg-engine.mjs` `makeStores` eine Methode `insertMany(records)` (nur Einfügen, neue IDs), `import.mjs` ruft sie statt der `put`-Schleife. Validierung pro Datensatz bleibt (`findIllFormedField`, `toRow`, `tx.json(subtasks)`, `blobBytes`).

```js
for (let i = 0; i < rows.length; i += 1000) {
  await tx`insert into ${tx(TABLES[name])} ${tx(rows.slice(i, i + 1000), ...COLUMNS[name])}`;
}
```

[VERIFIED: gegen die Test-DB ausgeführt] `postgres` 4.3.0 fügt mehrzeilig mit leeren und gefüllten `uuid[]`, `jsonb` und `null`-Datum korrekt ein. Parametergrenze 65534 (14 Spalten bei Tasks), daher 1000er-Blöcke; Anhang-Bytes in kleinen Blöcken (z. B. 10) wegen Speicher. Die `change_log`-Trigger sind `for each row` und feuern unverändert. `perEntity` ist 20000.

## 8. Rechtstexte und externe Links

| Stelle | Änderung |
|--------|----------|
| `tools/check-deps.mjs:18` `EXTERNAL_LINKS` | Schlichtungsstelle entfernen (wirkt auch auf `html-rules.test.mjs:25`, das `stripAllowedLinks` nutzt); `check-deps.test.mjs` prüfen |
| `test/unit/legal-pages.test.mjs:10` | `ALLOWED_URLS` auf zwei Ziele |
| `test/unit/legal-pages.test.mjs:70` | `'schlichtung'` aus der Id-Liste; besser zusätzlich prüfen, dass die Id fehlt |
| `accessibility.de.html` / `.en.html` Zeile 46, 67-68 | TOC-Eintrag und Abschnitt entfernen; Zeile 63/64 Absatz ergänzen; Zeile 35 Stand |
| `privacy.de.html` / `.en.html` Zeile 107 | Satz ersetzen; Zeile 35 Stand |

`tools/check-placeholders.mjs` läuft im Release (`build-release.mjs`); keine neuen Platzhalter.

## 9. Hosting-Doku

### Vorhandener Stand

`docs/hosting-headers.md` mischt Dev-Stand, Produktionsergänzungen, All-Inkl, nginx und Caddy. nginx/Caddy zeigen auf `/srv/join/dist` (`npm run build`), es fehlt jeder `/api`-Proxy, und der All-Inkl-Abschnitt nennt die Subdomain (nach D-28 gehört sie nur in `deploy-allinkl.md`).

### Bestehende Doku-Tests, die weiter passen müssen (`test/unit/csp.test.mjs`)

CSP-Zeile exakt; nginx-Snippet `snippets/join-security.conf` mit allen Headern; jede `location` mit `add_header` bindet das Snippet ein; `root /srv/join/dist;`, `location ~ /\. { deny all; }`, `tools|test|docs|scripts`; Caddy `root * /srv/join/dist` und `respond @hidden 404`. Wird der Pfad auf den Release-Ordner umgestellt, Test mitändern.

### Neuer Abgleich (D-28)

Aus `scripts/htaccess.template` alle Zeilen `Header (always )?(set|merge) <Name> "<Wert>"` samt `<FilesMatch>`-Kontext lesen, `__CSP__` durch `CSP` ersetzen und gegen eine maschinenlesbare Tabelle oder einen Codeblock im Abschnitt "Statischer Release" vergleichen, in beide Richtungen (nichts fehlt, nichts erfunden). Zusätzlich Cache-Regeln (`no-cache` für html/js/mjs/css/svg/webmanifest, `max-age=2592000` für woff2/png/ico, kein `immutable`). `release.test.mjs:62` prüft bereits das erzeugte `.htaccess`.

### Servermodus: Fakten aus dem Code

| Thema | Vorgabe |
|-------|---------|
| Start | `npm run migrate`, dann `node server/main.mjs` (migriert auch selbst, `main.mjs:93`); `.env` per `--env-file-if-exists` (`package.json:7`) |
| Auszuliefernde Dateien | der Server importiert `src/data/*`, `src/app/auth/password.js`, `scripts/serve.mjs`, `tools/csp.mjs`; `server/` mit eigenem `npm ci` |
| Statik | Node liefert alles mit `Cache-Control: no-store` (`serve.mjs` `HEADERS`). Deshalb empfohlen: nginx liefert die Release-Dateien selbst und proxyt nur `/api/` |
| `TRUST_PROXY=true` | `getClientIp` nimmt den **letzten** `X-Forwarded-For`-Eintrag; CSRF-Fallback akzeptiert `X-Forwarded-Host`. Der Proxy muss beide setzen bzw. überschreiben (`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; proxy_set_header X-Forwarded-Host $host; proxy_set_header Host $host;`); Node nur auf `127.0.0.1` |
| Body-Größen | Import 50 MiB + 1 KiB (`app.mjs`), Anhang `UPLOAD_MAX_BYTES` + 1 KiB, Entitäten 256 KiB, Auth 16 KiB: `client_max_body_size` 1m global, 6m `/api/attachments`, 51m `/api/import` |
| Zeitlimits | App liest Import-Body höchstens 240 s, Client wartet 300 s: `proxy_read_timeout 300s`; für `/api/import` `proxy_request_buffering off`, damit die App-Grenzen wirken [ASSUMED] |
| Cookie | `COOKIE_SECURE=true` ergibt `__Host-join_session` |

### Logs ohne Personenbezug (wichtig)

```nginx
log_format join_noip '$time_iso8601 "$request_method $uri" $status $body_bytes_sent';
access_log /var/log/nginx/join.access.log join_noip;
error_log  /var/log/nginx/join.error.log crit;   # error_log nennt sonst "client: <IP>"
```

`$uri` enthält keine Query. Der Hinweis zu `error_log` ist [ASSUMED] (nginx-Format ist dort nicht konfigurierbar).

PostgreSQL: Bei doppelter Registrierung protokolliert der Server `DETAIL:  Key (email_norm)=(…) already exists.` samt `STATEMENT` [VERIFIED: `docker logs join-db-test-1`, 328 DETAIL-Zeilen]. Für die Produktion dokumentieren: `log_error_verbosity = terse` (kein DETAIL), `log_min_error_statement = panic` (keine Statements), `log_connections = off`, `log_parameter_max_length_on_error = 0` [CITED: postgresql.org/docs/current/runtime-config-logging.html; Werte aus Trainingswissen, beim Schreiben gegenprüfen]. Die App verlässt sich auf 23505 für `EMAIL_TAKEN` (`auth.mjs`), deshalb ist das Konfiguration, kein Code.

### Backup

`pg_dump -Fc` täglich, Rotation, verschlüsselt außerhalb des Servers, Probe-`pg_restore` in eine Wegwerf-DB (D-28). Aufräumfristen aus D-16 in dieselbe Sektion.

## Architecture Patterns

```
Browser ── /api/* ──> nginx (TLS, Log ohne IP) ──> Node/Hono (csrf -> session -> default-deny -> bodyLimit -> Route)
   │                      │                              │
   └─ Statik <────────────┘ (Release-Dateien)            ├─> PgEngine-Tx (Advisory-Lock, Trigger -> change_log)
                                                         └─> Intervall 1 h: runPurge (Sitzungen, Undo, Importe, change_log)
```

Projektmuster: dynamisches `import()` für selten genutzte Pfade; `data-i18n`-Schlüssel am Element statt fertigem Text (`setText`/`rekey`); Server-Logs nur feste Texte plus `name`/`code`; Migrationen nummeriert; CRLF-Checkout beibehalten.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| Sichtbarkeit über dem Dialogfuß | eigene Scroll-Rechnung | `scrollIntoView({block:'nearest'})` plus vorhandenes `scroll-padding-block-end` (`dialog.css:10`), Fußhöhe wie `dialog-metrics.js` `measure` |
| Routenmuster | URL-Regex | `routePath` aus `hono/route` |
| Mehrzeilen-Insert | String-SQL | `tx(rows, ...cols)` |
| Plural/Listen beim Neuzeichnen | eigene Logik | vorhandene `plural`, `Intl.ListFormat` |

## Common Pitfalls

1. **Test klickt vor Boot-Ende.** Sichtbar heißt nicht fertig; auf `html[data-ready]` oder ein fachliches Signal warten.
2. **`route.fetch()` wirkt auf den Cookie-Jar** des Kontexts sofort.
3. **Geteilte E2E-DB** zwischen Browser-Projekten (Abschnitt 5).
4. **Abgebrochene Playwright-Läufe** (Zeitlimit der Shell) lassen `join_*_test`-DBs zurück, weil das globalTeardown nicht läuft. Nach solchen Läufen prüfen.
5. **Komplett geleertes `change_log`** (Abschnitt 4).
6. **`announce()`-Umleitung** bricht vorhandene `#announcer`-Erwartungen.
7. **Budget:** Messung nach den Fixes wiederholen; nur statische Importe zählen.

## 10. Vorschlag für den Plan-Schnitt

Hauptkonflikte: `task/dialog.js`, `contacts/controller.js`, `src/i18n/{de,en}.js`, `data-settings-server.js`. i18n-Schlüssel deshalb vorab in einem Plan anlegen.

| Welle | Plan | Inhalt | Dateien (exklusiv je Welle) |
|-------|------|--------|------------------------------|
| 1 | 01 | Wackeltest, `inflightIp` für E2E, WebKit-Fokus-Erwartungen | `auth-server.spec.js`, `tools/e2e-server.mjs`, `data-server.spec.js` |
| 1 | 02 | Budget-Entlastung (memory-engine) | `data/index.js`, `auth/registry.js`, Unit-Tests |
| 1 | 03 | Alle neuen/geänderten i18n-Schlüssel, DE=EN-Test | `i18n/*`, `i18n.test.mjs` |
| 1 | 04 | Migration 0010, Aufräumjobs, `CHANGE_LOG_RETENTION_DAYS` | `server/migrations`, `db/purge.mjs`, `main.mjs`, `config.mjs`, `changes.mjs`, `entities.mjs` (nur `readSnapshot`) |
| 2 | 05 | 500er-Log, Log-Audit-Test, `PATCH me` | `errors.mjs`, `auth.mjs`, neuer Test |
| 2 | 06 | Server-IN: Restore-Limit, Namensspiegelung, Anhangfehler, Sammel-Insert, 50-ms-Pausen | `entities.mjs`, `import.mjs`, `pg-engine.mjs`, `import.db.test.mjs` |
| 2 | 07 | Dialog-Sichtbarkeits-Helfer, Konto löschen, Import-Dialog (inkl. 13-IN-01/05/06/07/10) | `dialog-metrics.js`, `account-delete-server.js`, `data-settings-server.js`, `export.js`, `settings.css`, `dialog.css` |
| 2 | 08 | Announcer (Dialog-Region, FIFO), `busy.js`, Sync/Poller (12-IN-01 bis 04, 06, 13), Übersicht-Knopf | `announcer.js`, `busy.js`, `sync*.js`, `poller.js` |
| 3 | 09 | Task-Dialog-IN (07, 09, 11, 12, 14), Task-Fuß | `task/dialog.js`, `task-dialog.css` |
| 3 | 10 | Kontakte (13-IN-03/09/11, 12-IN-09/10), Konflikttexte, Spalten-Dialog, Boot-Fehler, ggf. Lazy-Split | `contacts/*`, `columns.js`, `labels-dialog.js`, `boot-page.js`, `shell.js`, `sync.css` |
| 3 | 11 | Rechtstexte, Hosting-Doku, Doku-Abgleichtest | HTML, `docs/*`, `check-deps.mjs`, `legal-pages.test.mjs`, `csp.test.mjs` |
| 4 | 12 | Zwei-Nutzer-Spec, Browser-Projekte, E2E-Wartezeiten (12-IN-08) | `playwright.server.config.js`, `two-users.spec.js`, `sync*.spec.js` |
| 4 | 13 | axe-/Sichtbarkeits-Matrix | neue Specs, `helpers.js` |
| 5 | 14 | Abnahme D-30, VALIDATION, MORNING-CHECKS | — |

Server-Pläne 05/06 und UI-Pläne dürfen parallel laufen; E2E-Läufe aber nicht gleichzeitig (feste Ports).

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` (Unit, Server), Playwright 1.66.1, `@axe-core/playwright` |
| Config | `playwright.config.js`, `playwright.server.config.js` |
| Quick run | `npm run test:unit` |
| Full suite | `npm test`, `npm run test:server`, `npm run test:e2e:server` |

### Anforderungen und Entscheidungen

"neu" heißt: Datei/Fall entsteht in der Phase (Namen sind Vorschläge).

| ID | Verhalten | Typ | Befehl | Vorhanden |
|----|-----------|-----|--------|-----------|
| ACC-07 / D-23 | DE/EN Schlüssel, kein unübersetzter Text | unit | `node --test test/unit/i18n.test.mjs` | ja, Fall neu |
| ACC-07 / D-23 | Kontrast beide Themes | unit | `npm run contrast` | ja |
| ACC-07 / D-22 | axe-Matrix | e2e | `npx playwright test -c playwright.server.config.js a11y` | teils, neu |
| D-01 bis D-03 | Fehlerbox über dem Fuß, 3 Viewports | e2e | `… playwright.server.config.js dialog-errors` | neu |
| D-04, D-05 | Import, Task-Fuß, Boot-Fehler, Übersicht | e2e | `npx playwright test --project=edge` und Server-Specs | teils |
| D-06 | Ansage in `[data-announcer]` | e2e | `… playwright.server.config.js sync-a11y` | Fall neu |
| D-07 bis D-09 | Wackeltest | e2e | `npx playwright test -c playwright.server.config.js -g "laufender Datenanfrage" --repeat-each 30 --workers=4`, dann 3× `npm run test:e2e:server` | ja |
| D-10 | keine festen Pausen | server/e2e | `npm run test:server`; `grep -c waitForTimeout test/e2e-server/sync*.js` | ja |
| D-11, D-12 | Budget, Reserve ≥ 1 KB | unit | `BUDGET_DUMP=1 node --test test/unit/budget.test.mjs` | ja |
| D-13, D-14 | Log-Audit | server | `node --test server/test/log-audit.db.test.mjs` | neu |
| D-15, D-17 | vier Purge-Jobs, Feed-Reset | server | `node --test server/test/purge.db.test.mjs server/test/changes.db.test.mjs` | teils, neu |
| D-16, D-26, D-27 | Rechtstexte, Links | unit | `node --test test/unit/legal-pages.test.mjs test/unit/html-rules.test.mjs && npm run deps` | ja, anpassen |
| D-18 bis D-21 | Zwei Nutzer, 3 Engines | e2e | `ALL_BROWSERS=1 … two-users --project=<engine>` je Engine | neu |
| D-24 | Server-IN, Import 2000 Tasks < 5 s, Migration | server | `npm run test:server` | ja, Fälle neu |
| D-24 | Client-IN | unit/e2e | `npm run test:unit`, Server-Specs | teils |
| D-28, D-29 | Doku-Abgleich | unit | `node --test test/unit/csp.test.mjs test/unit/release.test.mjs` | ja, Fall neu |
| D-30 | Release | unit | `npm run release && node --test test/unit/release.test.mjs` | ja |

### Sampling Rate

- **Je Task:** betroffene Unit-/Server-Datei, bei UI zusätzlich die betroffene Spec.
- **Je Welle:** `npm run test:fast`, `npm run test:e2e:server`; nach Announcer-/Dialog-Änderungen auch `npm run test:e2e`.
- **Phasen-Gate:** D-30.

### Wave 0 Gaps

- [ ] `server/test/log-audit.db.test.mjs` (D-13/14)
- [ ] `server/test/purge.db.test.mjs` (D-15/17)
- [ ] `test/e2e-server/two-users.spec.js` (D-19/21)
- [ ] axe-/Sichtbarkeits-Matrix, gemeinsames `scan()` in `helpers.js`
- Framework-Installation: keine.

## Security Domain

| ASVS | Applies | Control |
|------|---------|---------|
| V2 Authentication | ja | unverändert; Rate-Limit-Lockerung nur im E2E-Skript |
| V3 Session | ja | Cookie-Attribute nicht lockern (D-20); Purge abgelaufener Sitzungen |
| V4 Access Control | ja | Restore-Limit (11-IN-01), `imports` PK je Nutzer |
| V5 Input Validation | ja | Validierung im Sammel-Insert je Datensatz beibehalten |
| V6 Cryptography | nein | keine Änderung |
| V7 Logging | ja | Abschnitt 3 und 9 |

| Pattern | STRIDE | Mitigation |
|---------|--------|------------|
| Personenbezug in DB-/Proxy-Logs | Information Disclosure | `terse`, `panic`, nginx-Format ohne IP |
| Gefälschtes `X-Forwarded-*` | Spoofing | Proxy überschreibt, Node nur Loopback |
| Import-Vorwegnahme | DoS | PK `(user_id, id)` |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Fix-Zuwachs am Budget ca. 0,7 bis 1 KB | 2 | Lazy-Split oder D-12 nötig |
| A2 | nginx `error_log` enthält Client-IPs und hat kein eigenes Format | 9 | Doku ungenau |
| A3 | PostgreSQL-Logparameter wirken wie genannt | 9 | E-Mails in DB-Logs |
| A4 | `proxy_request_buffering off` für Import sinnvoll | 9 | App-Zeitlimit greift anders |
| A5 | kein Index auf `change_log.at` nötig | 4 | langsamerer Purge |

## Open Questions (RESOLVED)

1. **(RESOLVED: umsetzen, Plan 14-04/14-08)** **Boden-Tabelle für `change_log`** (Abschnitt 4): liegt über D-15 hinaus, folgt aber dessen Ziel. Empfehlung: umsetzen.
2. **(RESOLVED: in 14-20 beobachten und dokumentieren, kein Retry)** **Firefox "Page crashed"** (einmal): Ursache unbekannt. Bei Wiederholung dokumentieren, nicht per Retry verdecken.
3. **(RESOLVED: Einmallauf in 14-20)** **Nicht in FF/WebKit geprüfte Specs** (mode, sync*, dialog-small, data-a11y, contract): Ergebnis erst in Welle 4.

## Sources

### Primary (HIGH)
- Codebase und Läufe dieser Sitzung (Playwright, Budget, Kontrast, Test-DB, `docker logs`, `node_modules` von Hono und node-server)

### Secondary / Tertiary
- postgresql.org, Laufzeitkonfiguration Logging (zitiert, nicht abgerufen: LOW bis MEDIUM)
- nginx-Verhalten aus Trainingswissen (LOW)

## Metadata

**Confidence:** Wackeltest HIGH; Budget HIGH (Messung), Zuwachsschätzung LOW; Betrieb MEDIUM; IN-Stände HIGH (Stichprobe per Code; "erledigt" ohne Testprüfung).
**Valid until:** bis zur nächsten Codeänderung an den genannten Dateien (Zeilennummern Stand `1c60fae`).
