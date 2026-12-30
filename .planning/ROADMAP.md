# Roadmap: Join (Refactoring 2026)

## Milestones

- ✅ **v1.0 Frontend v1 – Tiefsee** — Phasen 1–7 (shipped 2026-12-23)
- 🚧 **v2.0 Backend – gemeinsames Board** — Phasen 8–14 (in Planung)
- 📋 **v3 App & KI** — MCP-Server, native App bzw. PWA (geplant, noch nicht definiert)

## Phasen

<details>
<summary>✅ v1.0 Frontend v1 – Tiefsee (Phasen 1–7) — SHIPPED 2026-12-23</summary>

- [x] Phase 1: Fundament & Designsystem Tiefsee (12/12 Pläne) — completed 2026-12-22
- [x] Phase 2: Domain & Datenschicht (6/6 Pläne) — completed 2026-12-22
- [x] Phase 3: Shell, Auth & Kontakte (9/9 Pläne) — completed 2026-12-22
- [x] Phase 4: Board, Tasks & Detail (7/7 Pläne) — completed 2026-12-23
- [x] Phase 5: Drag & Drop und Tastatur-Verschieben (7/7 Pläne) — completed 2026-12-23
- [x] Phase 6: Übersicht & Erweiterungen (9/9 Pläne) — completed 2026-12-23
- [x] Phase 7: Rechtliches, Datenhoheit & Härtung (12/12 Pläne) — completed 2026-12-23

Vollständige Phasendetails: `.planning/milestones/v1.0-ROADMAP.md`. Requirements: `.planning/milestones/v1.0-REQUIREMENTS.md`. Audit: `.planning/milestones/v1.0-MILESTONE-AUDIT.md`.

</details>

### 🚧 v2.0 Backend – gemeinsames Board (Phasen 8–14)

Hono und PostgreSQL ersetzen für angemeldete Nutzer die lokale IndexedDB; ein Team arbeitet gemeinsam auf einem Board. Der Gast bleibt eine lokale Demo. Grundlage: `.planning/research/SUMMARY.md`.

- [x] **Phase 8: Server-Fundament** - Server-Gerüst, Docker-Postgres, Migrationen, Konfiguration, Test-DB, same-origin (completed 2026-12-24)
- [x] **Phase 9: PgEngine und Server-Repository** - Dieselbe Fachlogik auf Postgres, Contract-Suite grün gegen die Datenbank
 (completed 2026-12-25)
- [x] **Phase 10: Authentifizierung und Querschnitt-Schutz** - Registrierung (open/code/closed), Login, Sessions, CSRF, Default-deny, Rate-Limit
 (completed 2026-12-26)
- [x] **Phase 11: REST-API, HttpRepository und Moduswechsel** - Gemeinsames Board über HTTP, Anhänge, Undo, Gast/Server-Trennung (completed 2026-12-29)
- [x] **Phase 12: Sync, Konflikte und Fehler-UX** - Polling, Versionskonflikte, Hinweise, barrierefreie Fehlerzustände (completed 2026-12-29)
- [x] **Phase 13: Konto, Team-Identität und Datenhoheit** - Eigener Kontakt, Import, Export, Kontolöschung, Datenschutztexte (completed 2026-12-29)
- [x] **Phase 14: Härtung und Abnahme** - Querschnittsnachweise: i18n, Kontrast, axe, Browser, Log-Audit, Hosting-Doku (completed 2026-12-30)

## Phase Details

### Phase 8: Server-Fundament

**Goal**: Entwickler kann Datenbank und Server lokal reproduzierbar starten, und das Fundament (Schema-Migrationen, Konfiguration, Test-Isolation, same-origin-Auslieferung) steht, bevor Fachlogik darauf gebaut wird
**Depends on**: Nothing (erste Phase von v2.0; baut auf v1.0 auf)
**Requirements**: SRV-01, SRV-02, SRV-03, SRV-05, SRV-06
**Research-Flag**: keine (Standardmuster: Migrationsrunner, Docker Compose, Test-DB-Isolation)
**Success Criteria** (what must be TRUE):

  1. Entwickler startet mit `docker compose up` PostgreSQL und mit einem npm-Skript den Server; unter derselben Origin liefert der Server Frontend und `/api/health`, die CSP `default-src 'self'` bleibt unverändert und die Konsole meldet keine Verstöße
  2. Der Migrationsrunner wendet nummerierte SQL-Dateien idempotent, transaktional und mit Checksumme an; ein zweiter Lauf ändert nichts, eine nachträglich geänderte, bereits angewendete Migration wird abgelehnt
  3. `server/package.json` enthält ausschließlich `hono`, `@hono/node-server` und `postgres` als Laufzeit-Abhängigkeiten, und `check-deps` für das Frontend bleibt grün
  4. Server-Tests laufen gegen eine isolierte `_test`-Datenbank ohne Restzustand und sind getrennt aufrufbar; `npm test` läuft ohne Docker durch und überspringt DB-Tests mit klarer Meldung
  5. Datenbank-URL, Registrierungsmodus, Team-Code, Sitzungsdauern und Upload-Limits kommen aus Umgebungsvariablen mit dokumentierten Standardwerten (`.env.example`); fehlende Pflichtwerte brechen den Start mit verständlicher Meldung ab, im Repo liegen keine Geheimnisse

**Plans**: 6 plans
Plans:
**Wave 1**

- [x] 08-01-PLAN.md — server/-Paket (3 gepinnte Deps), check-deps-Erweiterung, Git/ESLint-Konfiguration, Test-Wrapper und Root-Skripte

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 08-02-PLAN.md — loadConfig(env) mit Validierung (TDD) und .env.example
- [x] 08-03-PLAN.md — Migrationsrunner (Checksumme, Advisory-Lock, Tx pro Datei), Pool, 0001_init.sql

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 08-04-PLAN.md — docker-compose (db, db-test), Test-DB-Helfer mit Schutz/Skip, DB-Tests des Runners
- [x] 08-05-PLAN.md — createStaticHandler-Refactor, Hono-App /api/health, kombinierter Server, migrate-CLI

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 08-06-PLAN.md — Abnahme mit Docker (Checkpoint), Morning-Checks A1–A6

### Phase 9: PgEngine und Server-Repository

**Goal**: Der Server führt dieselbe Repository-Fachlogik wie das Frontend aus, mit Postgres als Speicher, und beweist das durch die bestehende Contract-Suite, bevor HTTP und Auth ins Spiel kommen
**Depends on**: Phase 8
**Requirements**: SRV-04
**Research-Flag**: Spike nötig (`postgres.js` `sql.begin`, `set_config(..., true)`, `pg_advisory_xact_lock`, Trigger mit `INSERT ... ON CONFLICT`, Reihenfolge `#clearOtherDone` gegen den partiellen Unique-Index)
**Success Criteria** (what must be TRUE):

  1. Die vorhandene Contract-Suite läuft grün gegen `Repository` über `PgEngine` direkt in Postgres, inklusive Kaskaden, Delete-Snapshot und erwarteter Ereignisse
  2. Zwei parallele Updates mit derselben Version ergeben genau einen Sieger und einen Versionskonflikt; parallele Verschiebungen (`Promise.all`) in dieselbe Spalte erzeugen eine eindeutige, deterministische Reihenfolge
  3. Jede Datenänderung (auch Kaskaden) landet atomar im `change_log` mit ansteigender Sequenz und Urheber-Instanz
  4. Alles unter `src/data/` bleibt DOM-frei und ist in Node importierbar; ein Test sichert das ab, sodass das Frontend ohne Umzug dieselben Module weiter nutzt

**Plans**: 4 plans
Plans:
**Wave 1**
- [x] 09-01-PLAN.md — Migration 0002 (Entitäten, change_log, Trigger, deferrable columns_one_done), mappers.mjs, mapPgError
**Wave 2**
- [x] 09-02-PLAN.md — PgEngine (Advisory-Lock, join.by, readonly REPEATABLE READ) und Contract-Runner gegen Postgres
**Wave 3**
- [x] 09-03-PLAN.md — Engine-Zusatztests (setDoneColumn beide Richtungen, Reset-Pfade, Parität, Fehler) und DOM-Freiheit von src/data
**Wave 4**
- [x] 09-04-PLAN.md — Parallelität, change_log-Nachweise, Phasen-Gate und MORNING-CHECKS

### Phase 10: Authentifizierung und Querschnitt-Schutz

**Goal**: Nutzer können sich je nach Registrierungsmodus registrieren, anmelden und abmelden, und jede API-Route entsteht hinter Default-deny, CSRF-Schutz und Rate-Limit
**Depends on**: Phase 9
**Requirements**: AUTH-07, AUTH-08, AUTH-09, AUTH-10, AUTH-11, AUTH-12, AUTH-13, AUTH-15
**Research-Flag**: Recherche nötig (`crypto.argon2` in Ziel-LTS inkl. Stabilität und scrypt-Fallback, `@hono/node-server` 2.x und Hono-Cookie/`getConnInfo` per Context7, aktuelle OWASP-Parameter, Safari-`Secure`-Cookie auf `localhost`)
**Success Criteria** (what must be TRUE):

  1. Nutzer registriert sich mit Name, E-Mail und Passwort; bei `REGISTRATION=open` ohne weitere Angabe, bei `code` nur mit gültigem Team-Code, bei `closed` gar nicht; die Maske zeigt je Modus Code-Feld bzw. Hinweis und nennt, dass alle Mitglieder dasselbe Board sehen
  2. Nutzer meldet sich an und bleibt über Seitenwechsel angemeldet (HttpOnly-Cookie, in Produktion `Secure` und `__Host-`); jeder Login erzeugt eine neue Sitzung, Abmelden macht die Sitzung serverseitig ungültig (alte Cookie-Werte liefern 401)
  3. Falsche E-Mail und falsches Passwort liefern dieselbe Antwort in gleicher Zeit; wiederholte Versuche pro IP und E-Mail werden gedrosselt, ohne IPs dauerhaft zu speichern
  4. Nutzer ändert sein Passwort mit Eingabe des alten; danach sind alle anderen Sitzungen beendet; bei Registrierung und Passwortwechsel erscheint ein Stärke-Hinweis ohne Fremddienst (Mindestlänge, lokale Liste häufiger Passwörter)
  5. Passwörter liegen nur als Argon2id-Hash (Fallback scrypt) und Sitzungstokens nur als Hash in der Datenbank; ein Test belegt, dass jede API-Route außer Anmeldung ohne Cookie 401 liefert und schreibende Aufrufe mit fremdem Origin trotz gültigem Cookie 403 liefern

**Plans**: 13 plans (6 + 7 Gap-Closure)
Plans:
**Wave 1**

- [x] 10-01-PLAN.md — Migration 0005 (users, sessions), Argon2id/scrypt-Hashing, Sitzungsspeicher mit Token-Hash, zentrale Cookie-Konfiguration

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 10-02-PLAN.md — Fehlerformat { error: { code } }, CSRF fail-closed, 415/413, Rate-Limiter, Sitzungs-Middleware und Default-deny (schließt AR-08-03)

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 10-03-PLAN.md — Auth-Routen (config, signup, login, logout, me, password), Sitzungs-Purge, Routen-Iterationstest

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 10-04-PLAN.md — AUTH_CODES, Stärke-Modul plus Passwortliste, Servermodus-Erkennung, ServerAuthGateway und Gateway-Fassade

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 10-05-PLAN.md — Signup je Modus, Login-Fehlerzustände, Einstellungen „Passwort ändern“, i18n DE/EN

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 10-06-PLAN.md — Server-E2E (playwright.server.config.js, Port 4174, Wegwerf-DB, axe)

**Gap-Closure Wave 1**

- [x] 10-07-PLAN.md — Limiter-Kern: reserve/release, acquire (In-flight je IP), Verdrängung des schwächsten Eintrags, IPv6-/64 (CR-01-Grundlage, WR-02)
- [x] 10-09-PLAN.md — Remember-Cookie folgt SESSION_REMEMBER_DAYS, Health ohne Sitzungs-Lookup (WR-01, WR-06)
- [x] 10-10-PLAN.md — Gateway-Codes NETWORK/SERVER/UNAUTHENTICATED, Logout bei 401, Shell-Fehlerbehandlung, deleteAccount-Sperre (CR-02, WR-03)

**Gap-Closure Wave 2** *(blocked on Wave 1 completion)*

- [x] 10-08-PLAN.md — Login/Passwortwechsel reservieren vor der Ableitung, In-flight-Grenze, BUSY zählt nur gegen IP, Paralleltest (CR-01, WR-05)
- [x] 10-11-PLAN.md — UI-Fehlertexte für neue Codes, Plural Minuten, BUSY-Text, PW_MIN (WR-03, IN-03/04/05)

**Gap-Closure Wave 3** *(blocked on Wave 2 completion)*

- [x] 10-12-PLAN.md — Modus im Marker, kein Abmelden bei Probe-Ausfall, Probe nur bei Server-Marker (WR-04, IN-06)

**Gap-Closure Wave 4** *(blocked on Wave 3 completion)*

- [x] 10-13-PLAN.md — „Konto löschen“ im Servermodus ausblenden, Server-E2E für CR-02/CR-03/WR-04 (CR-03)
**UI hint**: yes

### Phase 11: REST-API, HttpRepository und Moduswechsel

**Goal**: Angemeldete Nutzer arbeiten im Browser auf dem gemeinsamen Server-Board, das sich wie das lokale Board anfühlt, während der Gast ausschließlich lokal arbeitet
**Depends on**: Phase 10
**Requirements**: SYNC-01, SYNC-03, SYNC-07, SYNC-08, SYNC-09, AUTH-14
**Research-Flag**: Recherche nötig (Inventur der Contract-Fälle mit handgebauten Snapshots, `caps`-Flags, Snapshot-Felder in der UI, `getRequestListener` in `@hono/node-server` 2.x)
**Success Criteria** (what must be TRUE):

  1. Zwei angemeldete Nutzer sehen dasselbe Board mit denselben Tasks, Spalten, Labels und Kontakten und können sie anlegen, bearbeiten und löschen; die Contract-Suite läuft zusätzlich über HTTP grün
  2. Eine Karte per Drag oder Tastatur zu verschieben funktioniert auf dem Server; die Position berechnet der Server atomar, und bei Versionskonflikt wird das optimistische Update zurückgerollt und per Live-Region angesagt
  3. Löschen mit Undo stellt Task samt Anhängen und Zuweisungen auf dem Server wieder her; ist das Element inzwischen von anderen gelöscht, erscheint eine klare Meldung statt eines stillen Fehlers
  4. Nutzer lädt ein Bild an einen Task, der Server nimmt nur echte Bilder bis zum Größenlimit an, zeigt sie nur angemeldeten Nutzern und entfernt sie beim Löschen vollständig
  5. Der Gast ruft nie `/api` auf, ein angemeldeter Nutzer berührt nie die lokale IndexedDB; ein Wechsel zwischen Gast und Konto verändert keine Daten, und es gibt keinen Rückfall auf IndexedDB im Server-Modus
  6. Läuft die Sitzung ab, landet der Nutzer mit Hinweis auf dem Login und danach wieder auf der vorigen Seite (nur same-origin-Ziele); der Inhalt eines offenen Dialogs geht dabei nicht verloren

**Plans**: 14 plans
Plans:
**Wave 1**

- [x] 11-01-PLAN.md — Fehler-Wire-Format `src/data/wire.js`, Server-onError, `magicMatches` exportiert
- [x] 11-02-PLAN.md — `inTx`-Hook in PgEngine, Migration 0006_undo, Undo-Speicher mit TTL und Purge
- [x] 11-03-PLAN.md — i18n-Texte der UI-SPEC, Meldungskanal `notify`, Servermodus-Zweig in `reportStorageError`

**Wave 2**

- [x] 11-04-PLAN.md — Move mit `version`, Serialisierung je Karte, Konflikt-/404-Zweige für Karten, Spalten, Labels
- [x] 11-06-PLAN.md — Entitäten- und Sonderrouten mit Envelope, Snapshot-Cursor, Meta-Allowlist, Undo per `undoId`

**Wave 3**

- [x] 11-05-PLAN.md — Fehlerpfade Löschen/Undo/Speichern in Task-Dialog, Archiv, Quick-Add, Anhängen, Kontakten
- [x] 11-07-PLAN.md — Anhangs-Routen: roher Upload, Body-Limit, Magic Bytes, Anzahl, geschützte Auslieferung

**Wave 4**

- [x] 11-08-PLAN.md — `http-client` und `HttpRepository`, Contract-Suite über HTTP

**Wave 5**

- [x] 11-09-PLAN.md — `openRepositoryFor`, Gateways ohne IndexedDB im Server-Login, Standard-Labels mit festen IDs

**Wave 6**

- [x] 11-10-PLAN.md — Sitzungsablauf-Kern (`expireSession`, Entwurfs-Speicher), `openPageRepository`, Boot-Fehler sichtbar

**Wave 7**

- [x] 11-11-PLAN.md — Alle Seiten auf `openPageRepository`, Datenbereich im Servermodus ausgeblendet

**Wave 8**

- [x] 11-12-PLAN.md — Login-Hinweis, Entwurf sichern/wiederherstellen in Task- und Kontakt-Dialog
- [x] 11-13-PLAN.md — Contract-Server 4175, Contract-Suite im Browser, Zwei-Nutzer-E2E

**Wave 9**

- [x] 11-14-PLAN.md — E2E Moduswechsel, Verschiebe-Konflikt, Sitzungsablauf mit axe; Phasen-Gate
**UI hint**: yes

### Phase 12: Sync, Konflikte und Fehler-UX

**Goal**: Mehrere Nutzer sehen Änderungen der anderen zeitnah und verlässlich, Konflikte und Netzfehler sind sichtbar und für Screenreader zugänglich, ohne laufende Arbeit zu stören
**Depends on**: Phase 11
**Requirements**: SYNC-02, SYNC-04, SYNC-05, SYNC-06
**Research-Flag**: Recherche nötig (Konflikt- und Sync-Ansagen für Screenreader, Zusammenspiel Polling und optimistische Updates; manueller Test mit NVDA und VoiceOver)
**Success Criteria** (what must be TRUE):

  1. Ändert Nutzer A eine Karte, erscheint die Änderung bei Nutzer B ohne Neuladen; im unsichtbaren Tab pausiert die Abfrage und holt bei Rückkehr sofort nach
  2. Während B zieht, einen Dialog offen hat oder tippt, springt nichts und verliert den Fokus; die Änderungen werden danach übernommen
  3. Bearbeiten zweier Nutzer am selben Element überschreibt nie still: der zweite sieht eine verständliche Konfliktmeldung, seine Eingabe bleibt erhalten, und er kann neu laden oder seine Änderung erneut anwenden
  4. Fremde Änderungen zeigen einen dezenten Hinweis und eine kurze Hervorhebung der betroffenen Karten (bei `prefers-reduced-motion` ohne Animation) und werden gebündelt höchstens einmal höflich angesagt
  5. Offline, Timeout und 5xx erscheinen als sichtbarer, angesagter Hinweis mit manuellem Neuladen; die automatische Aktualisierung lässt sich abschalten und wieder einschalten

**Plans**: 13 plans
Plans:
**Wave 1**

- [x] 12-01-PLAN.md — Server: Migration 0008, GET /api/changes (Echo-Filter, Reset), Poll ohne Session-Touch, IN-02/IN-03
- [x] 12-02-PLAN.md — DOM-freier Poller, http-client-Signal/Fehlermerkmale, HttpRepository.changes(), sync-logic
- [x] 12-03-PLAN.md — notify mit Titel/Aktionen, Busy-Guard, Toast-Region im Dialog, Lesefehlertext
- [x] 12-04-PLAN.md — i18n DE/EN, Token --tint-remote, sync.css, sticky Dialog-Hinweis, Kontrast, CSS-Budget
- [x] 12-05-PLAN.md — IN-11 (gone), IN-08 (pendingId), IN-05 (fremder Entwurf)

**Wave 2**

- [x] 12-06-PLAN.md — Board atomar und fokus-erhaltend neu rendern, Übernahme-Schnittstellen, moveidle, Undo einreihen
- [x] 12-07-PLAN.md — Task-Dialog: Konflikt-UX mit zwei Aktionen, fremde Änderung, Busy, eine Ausgabe
- [x] 12-08-PLAN.md — Kontakte: Konflikt-UX, fokus-erhaltende Übernahme, Hervorhebung, IN-10
- [x] 12-09-PLAN.md — Spalten-, Labels- und Archiv-Dialoge: Hinweis im Dialog, Busy-Guard, Toast im Dialog

**Wave 3**

- [x] 12-10-PLAN.md — sync.js (Gate, Puffer, Übernahme, Ansage), Seitenverdrahtung, E2E sync und sync-busy

**Wave 4**

- [x] 12-11-PLAN.md — Banner, Statuszeile, Sync-Popover, Einstellung Automatisch aktualisieren, E2E sync-errors

**Wave 5**

- [x] 12-12-PLAN.md — E2E Konflikte (Task, Kontakt, Label, Spalte, Viewport, Archiv-Undo), Gast ohne Polling

**Wave 6**

- [x] 12-13-PLAN.md — axe auf allen neuen Zuständen, End-Budget, MORNING-CHECKS, VALIDATION, volle Suite
**UI hint**: yes

### Phase 13: Konto, Team-Identität und Datenhoheit

**Goal**: Nutzer haben im Team eine eigene Identität und behalten Hoheit über ihre Daten: Übernahme lokaler Daten, Export, Kontolöschung, ohne dass ein Einzelner das Team-Board zerstören kann
**Depends on**: Phase 12
**Requirements**: ACC-01, ACC-02, ACC-03, ACC-04, ACC-05, ACC-06
**Research-Flag**: Recherche nötig (Merge-Import mit Remap und Spalten-/Label-Zusammenführung; juristische Prüfung von Löschkonzept, Logs, Backups und Datenschutztexten)
**Success Criteria** (what must be TRUE):

  1. Nach der Registrierung existiert automatisch ein eigener, verknüpfter Kontakt, der Tasks zugewiesen werden kann und einen Initialen-Avatar zeigt; ein vorhandener Kontakt mit gleicher E-Mail wird nicht automatisch übernommen
  2. Nutzer importiert eine lokale `join-export`-v1-Datei ins Server-Board: Vorschau, ausdrückliche Bestätigung, nur Hinzufügen mit neuen IDs, alles oder nichts, Ergebnis als Statusmeldung; Gast-Daten werden nie automatisch hochgeladen
  3. Nutzer lädt das Server-Board als `join-export` v1 herunter und kann es im selben Format wieder importieren
  4. Nutzer löscht sein Konto nach Passwortbestätigung; Sitzungen, Konto und eigener Kontakt verschwinden, Zuweisungen werden gelöst, gemeinsame Tasks bleiben ohne Urheber, und der Dialog erklärt das vorher
  5. Im Server-Modus sind „Alle Daten löschen“ und „Ersetzen“-Import nicht mehr in der Lage, das gemeinsame Board für alle zu löschen
  6. Datenschutzerklärung und Hilfe (DE/EN) beschreiben Server-Speicherung, Sitzungs-Cookie, Logs ohne IP, Löschung und Registrierungsmodus, mit Platzhaltern für Betreiberdaten

**Plans**: 16 plans
Plans:
**Wave 1**

- [x] 13-01-PLAN.md — Migration 0009 (Konto↔Kontakt, Nachtrag, imports) und resetDb mit FK
- [x] 13-02-PLAN.md — planImport: reine Merge-Regeln (neue IDs, Spalten/Labels per Name, Self-Mapping) per TDD
- [x] 13-03-PLAN.md — notify ohne Layout-Sprung, dialog-metrics (ResizeObserver), Zusatzsatz sofort, tone
- [x] 13-04-PLAN.md — HttpRepository: snapshot, exportSnapshot mit Bytes, importMerge, linkedContactIds
- [x] 13-05-PLAN.md — Texte: i18n DE/EN, Datenschutz „Team-Version mit Server“, Hilfe (4 Themen), juristische Punkte

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 13-06-PLAN.md — Signup-Tx mit eigenem Kontakt, contactId, Namensabgleich bei PATCH me (genau eine Versionserhöhung)
- [x] 13-07-PLAN.md — Client-Verträge: Wire-Codes linked/duplicate, selfContactId, contactId, deleteServerAccount, gemeinsames Budget mit 13-03

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 13-08-PLAN.md — POST /api/import (Tx, Idempotenz, Limits), Roundtrip, keine Ersetzen-/Massenlösch-Route
- [x] 13-09-PLAN.md — Löschschutz CONTACT_LINKED (mit UUID-Prüfung), /api/contacts/linked, POST /api/auth/delete-account

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 13-10-PLAN.md — Dialog-CSS klein (statischer Hinweis, kompakter Fuß, Icon-Löschbutton) und E2E dialog-small

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 13-11-PLAN.md — /settings „Daten“ im Server-Modus: Export, Import mit Vorschau, E2E data-server inkl. Rückweg ins Gast-Board, Server-Gate
- [x] 13-12-PLAN.md — Team-Identität im Client: selfContactId überall, Verknüpft-Hinweise

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 13-13-PLAN.md — Kontakt-Löschen mit Version und Konfliktdialog

**Wave 7** *(blocked on Wave 6 completion)*

- [x] 13-14-PLAN.md — Konto-löschen-Dialog (Passwort, Folgen, Aufräumen) und E2E account-delete inkl. Fußmessung

**Wave 8** *(blocked on Wave 7 completion)*

- [x] 13-15-PLAN.md — E2E Team-Identität (account.spec) und Kontakt-Konflikt (conflict.spec)

**Wave 9** *(blocked on Wave 8 completion)*

- [x] 13-16-PLAN.md — axe (data-a11y), End-Budget, MORNING-CHECKS, VALIDATION, volle Suite und Release
**UI hint**: yes

### Phase 14: Härtung und Abnahme

**Goal**: Das vollständige System erfüllt die Qualitätsvorgaben des Projekts nachweisbar: neue Oberflächen sind zweisprachig, kontrastgeprüft, axe-frei und über mehrere Browser und beide Themes belastbar
**Depends on**: Phase 13
**Requirements**: ACC-07
**Research-Flag**: keine (Verifizieren und Dokumentieren; Safari-Cookie-Verhalten auf `localhost` im WebKit-Lauf prüfen)
**Success Criteria** (what must be TRUE):

  1. Registrierungs-Code, Konto, Konflikt- und Fehlermeldungen und Import-Vorschau sind in DE und EN vollständig übersetzt (identische Schlüsselmengen, Test grün)
  2. `axe` meldet auf allen neuen Seiten und Zuständen (Fehler, Konflikt, Dialoge) in beiden Themes und Sprachen keine Verstöße; Kontraste der neuen Elemente erfüllen AA
  3. Ein Zwei-Nutzer-E2E (zwei Browser-Kontexte) läuft in Chromium, Firefox und WebKit grün, inklusive Cookie-Verhalten auf `localhost`
  4. Ein Log-Audit zeigt, dass weder IPs, E-Mail-Adressen noch Request-Bodies protokolliert werden; Aufräumjobs entfernen abgelaufene Sitzungen, Undo-Einträge und alte Änderungsprotokolle
  5. `docs/hosting-headers.md` beschreibt Proxy, Cache-Regeln und Backup-Hinweis (`pg_dump`) für den späteren Betrieb

**Plans**: 22 plans
Plans:
**Wave 1**

- [x] 14-01-PLAN.md — Wackeltest auth-server (positives Signal statt Pause), inflightIp für E2E, Lastnachweis repeat-each 30 (E2E)
- [x] 14-02-PLAN.md — Budget-Entlastung: Memory-Fabriken aus dem Startgraphen
- [x] 14-03-PLAN.md — i18n-Schlüssel der Phase und Test „kein unübersetzter Text“
- [x] 14-04-PLAN.md — Migration 0010 (imports-PK je Nutzer, Kontaktnamen UTF-16, change_log_floor)
- [x] 14-05-PLAN.md — 500er-Log ohne Personenbezug, Log-Audit-Test, PATCH me 401
- [x] 14-06-PLAN.md — Rechtstexte (ohne Schlichtung, 7-Tage-Frist) und zwei externe Linkziele
- [x] 14-07-PLAN.md — Hosting-Doku Statischer Release und Servermodus, Abgleichtest mit htaccess.template

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 14-08-PLAN.md — Aufräumjobs mit runPurge, CHANGE_LOG_RETENTION_DAYS, Boden in Feed und Snapshot
- [x] 14-09-PLAN.md — Import-Server: Sammel-Insert, Einzelanhang zu groß, Test ohne feste Pausen
- [x] 14-10-PLAN.md — revealInDialog, Konto-löschen-Dialog, Dialog-CSS, dialog-errors.spec (E2E)
- [x] 14-11-PLAN.md — Announcer mit Dialog-Live-Region und FIFO, gesperrte Checkboxen per ARIA
- [x] 14-12-PLAN.md — Sync/Poller (12-IN-01 bis 04), Übersicht-Knopf
- [x] 14-13-PLAN.md — Task-Dialog-IN (Öffnungs-Token, späte Meldungen), Task-Fuß 320 px
- [x] 14-14-PLAN.md — Kontakte (CONTACT_LINKED, angezeigte Version, Sitzungsprüfung), Kontoname in der Kopfzeile
- [x] 14-15-PLAN.md — Boot-Fehler-Block, „Abbrechen“ im Spalten-Dialog, Labelname im Konflikt

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 14-16-PLAN.md — Import-Dialog: Sichtbarkeit, Duplikat, Breite, Sprachwechsel, Anhangfehler (E2E)
- [x] 14-17-PLAN.md — Server-IN entities: Upload-Limit beim Restore, bedingte Namensspiegelung

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 14-18-PLAN.md — E2E-Regression nach Announcer und UI-Fixes, Sync-Specs ohne waitForTimeout (E2E)

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 14-19-PLAN.md — E2E-Nachweise Task-Fuß, Hinweis-Abstand, Boot-Fehler, Übersicht-Knopf, CONTACT_LINKED (E2E)

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 14-20-PLAN.md — Browser-Matrix: ALL_BROWSERS-Projekte, Zwei-Nutzer-Spec mit Cookie und keepalive, Firefox/WebKit-Einmallauf (E2E)

**Wave 7** *(blocked on Wave 6 completion)*

- [x] 14-21-PLAN.md — axe-Matrix aller neuen Zustände in DE/EN × Hell/Dunkel, Kontrast-Manifest (E2E)

**Wave 8** *(blocked on Wave 7 completion)*

- [x] 14-22-PLAN.md — Abnahme: End-Budget, volle Suite mit dreifacher Server-E2E, Release, VALIDATION, MORNING-CHECKS
**UI hint**: yes

## Fortschritt

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Fundament & Designsystem Tiefsee | v1.0 | 12/12 | Complete | 2026-12-22 |
| 2. Domain & Datenschicht | v1.0 | 6/6 | Complete | 2026-12-22 |
| 3. Shell, Auth & Kontakte | v1.0 | 9/9 | Complete | 2026-12-22 |
| 4. Board, Tasks & Detail | v1.0 | 7/7 | Complete | 2026-12-23 |
| 5. Drag & Drop und Tastatur-Verschieben | v1.0 | 7/7 | Complete | 2026-12-23 |
| 6. Übersicht & Erweiterungen | v1.0 | 9/9 | Complete | 2026-12-23 |
| 7. Rechtliches, Datenhoheit & Härtung | v1.0 | 12/12 | Complete | 2026-12-23 |
| 8. Server-Fundament | v2.0 | 6/6 | Complete   | 2026-12-24 |
| 9. PgEngine und Server-Repository | v2.0 | 4/4 | Complete    | 2026-12-25 |
| 10. Authentifizierung und Querschnitt-Schutz | v2.0 | 13/13 | Complete    | 2026-12-28 |
| 11. REST-API, HttpRepository und Moduswechsel | v2.0 | 14/14 | Complete    | 2026-12-29 |
| 12. Sync, Konflikte und Fehler-UX | v2.0 | 13/13 | Complete    | 2026-12-29 |
| 13. Konto, Team-Identität und Datenhoheit | v2.0 | 16/16 | Complete    | 2026-12-29 |
| 14. Härtung und Abnahme | v2.0 | 22/22 | Complete    | 2026-12-30 |
