# Phase 14: Härtung und Abnahme - Context

**Gathered:** 2026-12-29
**Status:** Ready for planning
**Modus:** autonomer Lauf; alle Grauzonen ohne Rückfrage mit der empfohlenen Option entschieden (Protokoll in `14-DISCUSSION-LOG.md`, Bestätigung über `.planning/MORNING-CHECKS.md`).

<domain>
## Phase Boundary

Phase 14 liefert keine neue Fachfunktion. Sie weist nach, dass das Gesamtsystem aus v2.0 (Phasen 8–13) die Projektvorgaben erfüllt, und schließt die dafür nötigen Lücken:

1. **ACC-07:** Alle neuen Oberflächen aus Phase 10–13 (Registrierungs-Code, Konto, Konflikt- und Fehlermeldungen, Banner, Import-Vorschau, Konto löschen) sind DE/EN vollständig, in beiden Themes kontrastgeprüft und axe-frei (beide Sprachen, beide Themes, alle Zustände).
2. **Mehrere Browser:** ein Zwei-Nutzer-E2E (zwei Browser-Kontexte) läuft gegen den echten Server in Chromium/Edge, Firefox und WebKit grün, inklusive Cookie-Verhalten auf `localhost`.
3. **Betrieb:** Log-Audit (keine IPs, E-Mails, Request-Bodies), Aufräumjobs für Sitzungen, Undo, Importe und Änderungsprotokoll, Hosting-Doku für statischen Release und späteren Servermodus.
4. **Pflichtüberträge:** Blocker und Warnungen aus 13-UI-REVIEW, offene Warnungen aus 12-UI-REVIEW, Wackeltest `auth-server.spec.js:210`, JS-Budget der Kontaktseite, gesichtete IN-Befunde aus 11-/12-/13-REVIEW, Prüfung der externen Links in den Rechtstexten.

Nicht Teil der Phase: neue Features, echtes Deployment (API-04), Passwort-Reset per Mail, Aktivitätsprotokoll (API-05), Screenreader-Tests durch Menschen (bleiben in MORNING-CHECKS).

</domain>

<decisions>
## Implementation Decisions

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

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Planung und Anforderungen
- `.planning/ROADMAP.md` §„Phase 14: Härtung und Abnahme“ — Ziel und 5 Erfolgskriterien
- `.planning/REQUIREMENTS.md` — ACC-07 (einzige offene Anforderung)
- `.planning/MORNING-CHECKS.md` — alle Überträge „Phase 14“ (u. a. Abschnitte „UI-Review 12“, „UI-Review 13 – Pflichtumfang Phase 14“, „Phase 13 Code-Review, Regression und Verifikation“, Budget- und Wackeltest-Einträge)
- `.planning/PROJECT.md` — Constraints (WCAG 2.2 AA, DSGVO, keine Laufzeit-Abhängigkeiten)

### Reviews mit Überträgen
- `.planning/phases/13-konto-team-identit-t-und-datenhoheit/13-UI-REVIEW.md` — 2 Blocker, 7 Warnungen (D-01 bis D-04)
- `.planning/phases/12-sync-konflikte-und-fehler-ux/12-UI-REVIEW.md` — offene Warnungen (D-05)
- `.planning/phases/13-konto-team-identit-t-und-datenhoheit/13-REVIEW.md` §Info — IN-01 bis IN-13
- `.planning/phases/12-sync-konflikte-und-fehler-ux/12-REVIEW.md` §Info — IN-01 bis IN-14
- `.planning/phases/11-rest-api-httprepository-und-moduswechsel/11-REVIEW.md` §Info — IN-01 bis IN-11 (offen)
- `.planning/phases/13-konto-team-identit-t-und-datenhoheit/13-HUMAN-UAT.md`, `13-VERIFICATION.md` — ACC-07-Deferral

### Vorgängerentscheidungen
- `.planning/phases/13-konto-team-identit-t-und-datenhoheit/13-CONTEXT.md` — D-17 (keine Platzhalter in Rechtstexten), D-18 (dieselben Rechtsseiten für Release und Server), D-20 (juristische Punkte in MORNING-CHECKS), D-21/D-22 (Dialog-Hinweis mobil statisch, Layout-Ausgleich)
- `.planning/phases/13-konto-team-identit-t-und-datenhoheit/13-UI-SPEC.md` — Import-Vorschau, Konto-löschen-Dialog (Basis für 14-UI-SPEC)
- `.planning/phases/12-sync-konflikte-und-fehler-ux/12-UI-SPEC.md` — Banner, Boot-Fehler, Hinweise

### Code und Doku
- `test/e2e-server/auth-server.spec.js` (Test ab Zeile 209) — Wackeltest
- `test/unit/budget.test.mjs` — Budgets und Anhebungsverfahren
- `docs/hosting-headers.md`, `docs/deploy-allinkl.md`, `scripts/build-release.mjs`, `scripts/htaccess.template`, `tools/csp.mjs` — Hosting
- `server/main.mjs` (Aufräum-Intervall), `server/auth/sessions.mjs`, `server/db/undo-store.mjs`, `server/routes/changes.mjs`, `server/middleware/errors.mjs`, `server/middleware/rate-limit.mjs`, `server/config.mjs`, `.env.example` — Betrieb, Logs, Proxy
- `tools/check-deps.mjs`, `test/unit/html-rules.test.mjs`, `accessibility.de.html`, `accessibility.en.html`, `privacy.de.html`, `privacy.en.html` — externe Links, Rechtstexte
- `playwright.config.js`, `playwright.server.config.js`, `tools/e2e-server.mjs` — Browser-Matrix

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/ui/dialog-metrics.js` (ResizeObserver, Fußhöhe) und `src/ui/notify.js` (Hinweis ohne Layout-Sprung): Basis für den gemeinsamen Sichtbarkeits-Helfer (D-02).
- `test/e2e/dialog-small.spec.js`: Messmuster für Verdeckung durch den Dialogfuß (D-03).
- Bestehende axe-Specs (`a11y`, `data-a11y`) und das Kontrast-Manifest (`npm run contrast`) für D-22/D-23.
- Aufräum-Intervall in `server/main.mjs` (Sitzungen, Undo, Importe) – `change_log` wird dort ergänzt (D-15).
- `playwright.config.js` zeigt das `ALL_BROWSERS`-Muster für Firefox/WebKit (D-18).

### Established Patterns
- Budget-Anhebung nur mit Messwert im Kommentar von `budget.test.mjs`; dynamische Imports zählen nicht.
- Rechtstexte ohne Platzhalter; juristische Unsicherheiten nur in MORNING-CHECKS.
- Server-Logs nur mit festen Texten bzw. `err.name`/`err.code` (siehe `server/main.mjs`, `migrate-cli.mjs`).
- Migrationen als nummerierte SQL-Dateien; nächste ist `0010`.
- Windows-Checkout mit `core.autocrlf=true`: keine ganzen Dateien auf LF umstellen; Budgets werden im CRLF-Checkout gemessen.

### Integration Points
- `account-delete-server.js`, `data-settings-server.js`, `contacts/controller.js`, `task/dialog.js`, `app/sync.js`, `data/poller.js`, `ui/announcer.js`, `ui/busy.js`, `app/boot-page.js`, `app/sync-status.js` für die UI-/IN-Fixes.
- `server/routes/entities.mjs`, `server/routes/import.mjs`, `server/routes/auth.mjs`, `server/middleware/errors.mjs` für die Server-IN-Fixes.

</code_context>

<specifics>
## Specific Ideas

- Wackeltest: Ursache nachweisen, keine Retries, keine gelockerten Timeouts (ausdrückliche Vorgabe).
- BGG-Schlichtungsstelle: für ein privates Portfolio-Projekt nicht angeben (Empfehlung D-27, juristisch zu bestätigen).
- Hosting-Doku muss zum vorhandenen statischen Release passen und den späteren Servermodus samt `pg_dump` beschreiben.
- Keine persönlichen Daten ins Repo.

</specifics>

<deferred>
## Deferred Ideas

- Echtes Deployment des Servermodus auf einem VPS, Passwort-Reset per Mail (API-04) – späterer Milestone.
- Aktivitätsprotokoll pro Task (API-05) – späterer Milestone.
- Release aus dem esbuild-Bundle statt ungebündelter Quellen (Lighthouse) – optional, nicht Teil von ACC-07.
- Strengeres Limit für Import-Uploads am Zeitlimit (13-IN-12) – nur bei realem Missbrauch.

</deferred>

---

*Phase: 14-härtung-und-abnahme*
*Context gathered: 2026-12-29*
