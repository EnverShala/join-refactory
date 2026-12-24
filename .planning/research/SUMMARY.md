# Project Research Summary: Milestone v2.0 Backend – gemeinsames Board

**Project:** Join (Refactoring 2026)
**Domain:** Multi-User-Kanban für kleine Teams. Ein Node-Backend (Hono + PostgreSQL) mit Session-Auth wird an ein bestehendes offline-first Vanilla-Frontend (MPA, IndexedDB-Repository) angebaut.
**Researched:** 2026-12-24
**Confidence:** MEDIUM-HIGH (Versionen und Ist-Code HIGH, Sicherheits- und Sync-Muster MEDIUM)

Detailtiefe steht in `STACK.md`, `FEATURES.md`, `ARCHITECTURE.md` und `PITFALLS.md` (alle in diesem Ordner). Diese Datei löst die Widersprüche zwischen den vier Dateien auf und gibt dem Roadmapper eine klare Linie vor.

## Executive Summary

v2.0 ist kein Neubau, sondern ein Austausch hinter einer Naht, die v1.0 bewusst gebaut hat. Das `Repository` (`src/data/repository.js`) enthält die gesamte Fachlogik (Validierung, Versionen, Fractional Index, Kaskaden, Delete-Snapshot, Ereignisse) und spricht nur das schmale `Engine`-Interface. Die zentrale Empfehlung: **Die Fachlogik wird nicht auf dem Server neu geschrieben.** Der Server instanziiert dasselbe `Repository` über einer neuen `PgEngine`, der Browser bekommt eine `HttpRepository`-Fassade mit identischer Oberfläche. Die vorhandene Contract-Suite (502 Unit-Tests im Bestand) wird damit gegen Memory, IndexedDB, Postgres direkt und HTTP wiederverwendet. Das ist der größte Risikohebel des Milestones.

Der Server bleibt klein: genau drei Laufzeit-Abhängigkeiten (`hono`, `@hono/node-server`, `postgres`), alles andere sind Node-Bordmittel und eigener Code (Argon2id über `node:crypto`, Sessions in Postgres mit gehashtem Token, CSRF per Origin-/Fetch-Metadata-Prüfung, In-Memory-Rate-Limit, Migrationsrunner mit ca. 50 Zeilen). Frontend und API laufen **same-origin** (Reverse Proxy in Produktion, kombinierter Dev-Server lokal), dadurch entfallen CORS, CSP-Änderungen und `SameSite=None`. Abgleich per Polling über einen `change_log` mit Cursor, optimistisches Locking über `version` (jetzt auch für `moveTask`), Anhänge als `bytea`, Undo über `undo_log` statt Soft-Delete.

Die größten Risiken sind, nach Schaden sortiert: (1) **die offene Registrierung auf einem einzigen gemeinsamen Board** (wer sich registriert, sieht alles; ungelöste Produktentscheidung, siehe unten), (2) Fehlkonfiguration von Session, Cookie und CSRF (Hono-`csrf` allein schützt JSON und Roh-Uploads nicht), (3) halbes optimistisches Locking und Fractional-Index-Kollisionen beim Verschieben, (4) Vermischung von Gast- und Serverdaten im selben Browser, (5) a11y- und Datenschutz-Regressionen durch Polling-Ansagen, stumme Rollbacks und Logs mit IP/E-Mail. Alle fünf sind durch die unten vorgeschlagene Phasenfolge und Gates früh abfangbar.

## Offene Produktentscheidung (vor Requirements klären)

**Offene Registrierung bei genau einem gemeinsamen Board bedeutet: Jeder Fremde, der ein Konto anlegt, sieht und ändert alle Tasks, Kontakte (inklusive Namen und E-Mail-Adressen) und Anhänge.** Es gibt keine E-Mail-Verifikation, keine Rollen, keine Einladungen (alles Out of Scope). Rate-Limits und Passwortregeln bremsen Bots, lösen das Problem aber nicht. PITFALLS (m3) und FEATURES (Anti-Features) nennen das übereinstimmend die größte Produkt-Unsicherheit.

**Empfehlung: ein Konfigurationsschalter `REGISTRATION=open|code|closed`** (Architektur-Config sieht ihn bereits vor), serverseitig erzwungen und im Frontend sichtbar:

| Wert | Verhalten | Einsatz |
|---|---|---|
| `open` | Jeder kann sich registrieren (Nutzerwahl vom 2026-12-24) | lokale Entwicklung, Demo-Instanz mit Wegwerfdaten |
| `code` | Registrierung nur mit Einladungscode aus der Server-Konfiguration (`REGISTRATION_CODE`, Vergleich per `timingSafeEqual`, ins Rate-Limit einbezogen) | **Empfohlener Standard für jede echte Team-Instanz** |
| `closed` | Kein Signup, Konten nur per Skript/CLI anlegbar | nach Aufbau des Teams |

Konsequenzen für die Planung: Der Schalter gehört in Phase 3 (Auth) und nicht ins Nachlaufen. Die Signup-Maske muss je Modus korrekt reagieren (Code-Feld bei `code`, Hinweis bei `closed`, Fehlermeldung ohne Enumerations-Leck). Unabhängig vom Modus gilt: Signup-Seite weist sichtbar darauf hin, dass alle Mitglieder dasselbe Board sehen; E-Mail-Adressen anderer erscheinen nur im Kontakt-Detail, nicht in der Zuweisungsauswahl. **Der Nutzer sollte vor `/gsd:new-milestone`-Requirements entscheiden, welchen Default `.env.example` und die Doku empfehlen.** Empfohlen: `code`.

## Widersprüche zwischen den Recherche-Dateien und ihre Auflösung

| Thema | Positionen | Entscheidung | Begründung |
|---|---|---|---|
| **Build-Reihenfolge Engine vs. Auth** | ARCHITECTURE: PgEngine + Contract-Suite vor Auth (Auth erst Stufe 4, Routen vorher mit Test-Bypass). STACK/PITFALLS: Auth früh (P-B vor P-C), Default-deny von Anfang an. | **Hybrid: Engine zuerst (ohne HTTP, ohne Auth), danach Auth, danach erst die REST-Routen.** | Die Engine braucht weder Transport noch Nutzer und ist das größte technische Risiko, ihr grünes Signal trennt Logik- von Transportfehlern. Auth vor den Routen verhindert den Dev-Bypass-Nutzer und garantiert, dass jede Route hinter Default-deny geboren wird (K8). Auth ist klein genug, um die Engine-Phase nicht zu verzögern. |
| **Geteilter Code: `shared/` vs. `src/data/`** | STACK: neuer Ordner `shared/`, Dateien aus `src/data/` dorthin verschieben. ARCHITECTURE: Server importiert direkt `../src/data/*.js`, nichts verschieben. | **Kein Umzug, direkter Import aus `src/data/`.** | Vermeidet Churn in 502 Tests und `check-deps`/Build/CSP. Regel stattdessen testen: Alles unter `src/data/` bleibt DOM-frei (Unit-Test: importierbar in Node mit nur `Blob`/`crypto`). `wire.js` kommt neu in `src/data/`. |
| **Workspace vs. eigenes Lockfile** | STACK: npm-Workspace `server/`, Root-`package.json` mit `workspaces`. ARCHITECTURE: `server/package.json` mit eigenem Lockfile. | **Eigenes `server/package.json` und Lockfile, kein Workspace.** | Root bleibt garantiert frei von Laufzeit-Deps, `check-deps` bleibt gültig (nur um Server-Allowlist ergänzen), kein Hoisting-Risiko (STACK flaggte es selbst als MEDIUM). |
| **Undo-Löschen** | STACK/FEATURES/PITFALLS: Soft-Delete mit `deleted_at` und Aufräumjob. ARCHITECTURE: Hard Delete + `undo_log`/`undo_blobs`. | **Hard Delete + `undo_log` (TTL 24 h, nur der löschende Nutzer).** | Soft-Delete würde jede Query, jeden Unique-Index und die `exists`-Semantik der Contract-Suite verkomplizieren. Der Client-Snapshot-Roundtrip (bis 10 x 5 MB) wurde ausdrücklich verworfen. Tombstones fürs Polling entfallen, weil `change_log` Löschungen trägt. |
| **Polling-Mechanismus** | STACK: globaler `board_revision` + ETag/304. FEATURES/PITFALLS: `since=<revision>` mit Tombstones. ARCHITECTURE: `change_log` per Trigger + Cursor. | **`change_log` per Trigger, `GET /api/changes?since=N`, Echo-Filter per Instanz-ID.** | Atomar mit der Datenänderung, erfasst Kaskaden und spätere Schreiber (Import, MCP) automatisch, braucht keine Tombstones. Korrektheit hängt an einer dokumentierten Invariante: Jeder Schreib-Tx hält den globalen Advisory-Lock, damit ist Commit-Reihenfolge gleich `seq`-Reihenfolge. ETag bringt bei winziger Antwort wenig. |
| **Sperrgranularität** | PITFALLS K6: Advisory-Lock pro Spalte. ARCHITECTURE: ein globaler Schreib-Lock. | **Globaler `pg_advisory_xact_lock` für alle `readwrite`-Tx.** | Entspricht der IndexedDB-Serialisierung, macht Cursor-Korrektheit möglich, und ein Team-Board hat wenige Schreibvorgänge pro Sekunde. Sharding ist explizit außerhalb v2. |
| **Passwort-Hashing** | STACK/ARCHITECTURE: `crypto.argon2` (Argon2id). PITFALLS M3: `crypto.scrypt`. | **`crypto.argon2` (async) als Standard, `scrypt` (N=2^17, r=8, p=1, `maxmem` anheben) als dokumentierter Fallback.** `engines.node >=24.7`. | Argon2id ist die OWASP-Standardempfehlung und in Node 24.7+ und 26 vorhanden (Doku und lokaler Test bestätigt, Stabilitätsstufe nicht ausgelesen). Selbstbeschreibendes PHC-Format erlaubt Wechsel und Rehash. |
| **Anhänge: bytea vs. Dateisystem** | FEATURES: Dateisystem empfohlen, Entscheidung offen. STACK: offen. ARCHITECTURE: `bytea` in eigener Tabelle. | **`bytea` in `attachment_blobs`, Metadaten getrennt.** | Transaktional mit Löschen und Undo, ein `pg_dump` sichert alles, keine Waisen-Dateien. Revisit ab mehreren GB. Upload als roher Body (`image/*`), kein multipart, kein Base64. |
| **Move-Version und Reihenfolge-Kollision** | PITFALLS K6: Entweder versionspflichtig oder versionsfrei, Unique-Index auf `(column_id, position)`. FEATURES: Tiebreak per ID, kein Konflikt an den Nutzer. ARCHITECTURE: `moveTask` mit `version`, bei `CONFLICT` Rollback + Neuladen. | **`moveTask` bekommt immer `version` (Revisit-Punkt aus PROJECT.md erledigt).** Reihenfolge-Gleichstand wird deterministisch per `(sort_key COLLATE "C", id)` aufgelöst, kein Unique-Index. Bei 409: Rollback, Neuladen, Statusmeldung, kein Dialog. | Der Server berechnet den Schlüssel im Repository unter dem Lock aus aktuellen Nachbarn, damit entstehen praktisch keine Doppelschlüssel. Concurrency-Test mit `Promise.all` sichert die Invariante. |
| **Session-Lebensdauer** | STACK: 14 bis 30 Tage gleitend. ARCHITECTURE: 12 h gleitend, 30 Tage mit „angemeldet bleiben“. PITFALLS: 30 Tage absolut + 7 Tage Idle. | **12 h gleitend als Standard, 30 Tage bei `remember`, absolutes Maximum, `last_seen_at` höchstens alle ca. 5 min schreiben.** | `remember` existiert bereits im `AuthGateway`-Interface. Werte als Config, in Requirements bestätigen. |
| **Import: IDs behalten oder neu vergeben** | ARCHITECTURE: Idempotenz über UUID. PITFALLS K2: Server vergibt neue UUIDs mit Remap. | **Remap auf neue UUIDs, Spalten und Labels per Name zusammenführen, Vorschau + Bestätigung, alles in einer Transaktion, nur Hinzufügen.** | Das Board gehört dem ganzen Team. Client-IDs dürfen nie fremde Datensätze „treffen“. Doppelklick-Schutz über deaktivierten Button plus Import-Token. |
| **Statische Auslieferung** | PITFALLS: Hono könnte Statik liefern. STACK: `serve.mjs` proxyt `/api`. ARCHITECTURE: kombinierter `server/main.mjs`, `createStaticHandler()` aus `serve.mjs`. | **ARCHITECTURE-Variante.** Produktion: nginx/Caddy liefert `dist/`, proxyt `/api/`. | Eine Implementierung der Allowlist und Header, `npm run serve` bleibt abhängigkeitsfrei für die Gast-Demo. |
| **Kontakt-/Nutzer-Verknüpfung** | FEATURES: `contacts.user_id`. ARCHITECTURE: `users.contact_id`, `meta.selfContactId` pro Nutzer. | **`users.contact_id` (nullable), Verknüpfung mit vorhandenem Kontakt nur nach expliziter Bestätigung.** | E-Mail-Besitz ist unverifiziert, automatisches Verknüpfen wäre Identitätsübernahme. |

Einigkeit in allen vier Dateien (keine Diskussion nötig): same-origin ohne CORS, eigene CSRF-Middleware für alle unsicheren Methoden (Hono-`csrf` prüft nur Formular-Content-Types), opake Server-Sessions mit gehashtem Token statt JWT, `postgres.js` ohne ORM, handgeschriebene Validierung, Contract-Suite als Gate, Polling statt WebSocket, `node:test` gegen echtes Postgres.

## Key Findings

### Recommended Stack (aus STACK.md)

Frontend unverändert (keine Laufzeit-Abhängigkeiten). Server mit exakt drei gepinnten Laufzeit-Paketen, Versionen am 2026-12-24 per `npm view` geprüft.

**Core technologies:**
- **Node.js 26 LTS (Untergrenze 24.7):** Laufzeit, `crypto.argon2` ab 24.7, `--env-file`, `--watch`
- **`hono` 5.0.5:** Router und Middleware (`cookie`, `secure-headers`, `body-limit`, `validator`), Web-Standard-APIs, keine Abhängigkeiten
- **`@hono/node-server` 2.1.13:** Adapter. Achtung, Hauptversion 2 (Tutorials mit 1.x-API sind irreführend)
- **`postgres` (postgres.js) 4.3.0:** Tagged-Template-Queries (parametrisiert per Konstruktion), `sql.begin`, Pool, kein ORM
- **PostgreSQL 18 (Docker, Tag pinnen, vorher auf Docker Hub bestätigen):** `gen_random_uuid()` eingebaut
- **Eigener Code statt Pakete:** Argon2id über `node:crypto`, Sessions-Tabelle, CSRF-Middleware, Rate-Limit-Map, Migrationsrunner, Validatoren (Wiederverwendung von `schema.js`)
- **Tests:** `node:test` gegen eigene Test-DB (Docker, eigener Port, `tmpfs`), `app.request()` ohne Port, Playwright mit zwei Browser-Contexts für Mehrnutzer-E2E

### Expected Features (aus FEATURES.md)

**Must have (Table Stakes):**
- Registrierung, Login, Logout, Passwort ändern (alle anderen Sessions beenden), generische Login-Fehler, Rate-Limit, Session-Ablauf mit Rückkehr (`?next=`, nur interne Pfade) ohne Datenverlust im Dialog
- Ein gemeinsames Board für alle Angemeldeten, `version` überall, 409-Behandlung, `moveTask` mit Version, Lösch-Konflikt (404) mit sauberem Fokus
- Polling mit Pause bei `hidden`, Statusanzeige und Fehler-/Offline-UX, Hinweis „Board geändert“, Auto-Update abschaltbar plus manuelles Aktualisieren (WCAG 2.2.2)
- Anhänge serverseitig: Magic-Byte-Prüfung, Limits, authentifizierte Auslieferung mit `nosniff`, Undo-Löschen
- Import der lokalen `join-export`-v1-Daten (Vorschau, Bestätigung, nur Hinzufügen), Konto löschen mit definierter FK-Strategie (DSGVO Art. 17), Registrierte Nutzer zuweisbar (über Kontakt-Verknüpfung)

**Should have (Differenzierer, wenn Zeit):**
- „Überall abmelden“ (billig, `sessions` existiert)
- Export des Server-Boards als `join-export` v1 (Art. 20), Passwort-Blocklist lokal
- Adaptives Polling-Intervall, kurze Hervorhebung geänderter Karten (reduced-motion-konform)

**Defer:**
- Konfliktpanel mit Feldvergleich und automatisches feldweises Merge (zuerst einfache Variante: Rollback/Neuladen/„Meine Änderung erneut anwenden“)
- Sitzungsliste mit Geräten, Offline-Queue/Service Worker (v3), Passwort-Reset per Mail, Rollen/Einladungen, Aktivitätsprotokoll (API-05)

### Architecture Approach (aus ARCHITECTURE.md)

Server-`Repository` pro Request über `PgEngine` (billig, `by` je Request), Routen sind dünn (`entityRoutes(entity)`, Validierung ausschließlich im Repository), zentrales Fehler-Mapping über `wire.js`. Schreibantworten tragen den Envelope `{ data, events }`, weil die Contract-Suite exakte Ereignisse inklusive Kaskaden prüft.

**Major components:**
1. **`PgEngine`** (`server/db/pg-engine.mjs`): `tx()` mit `sql.begin`, globalem Advisory-Lock für `readwrite`, `REPEATABLE READ READ ONLY` für Snapshots, Row-Mapping (`sort_key COLLATE "C"`)
2. **Hono-App `createApp({ sql, config })`:** Default-deny-Auth-Middleware, CSRF, Rate-Limit, `entityRoutes`, Sonderrouten (`move`, `done-column`, `seed`, Anhänge, `snapshot`, `changes`, `import`)
3. **Auth-Modul:** `users`, `sessions` (Token-Hash), Argon2id mit Dummy-Hash und Hash-Semaphore, `users.contact_id` statt globalem `meta.selfContactId`
4. **`HttpRepository` + `http-client`:** gleiche Oberfläche wie `Repository`, typisierte Fehler (`NOT_FOUND`, `CONFLICT`, `VALIDATION`, `QUOTA`, `UNAUTHENTICATED`, `STORAGE_UNAVAILABLE`), Header `X-Join-Instance`
5. **`Poller` + `change_log`:** Trigger-gefüllter Feed, Cursor aus dem Snapshot, Ereignisse mit `remote: true`, Backoff, Pause bei `hidden`
6. **`openRepositoryFor(account)` + Composite-Gateway:** Gast bleibt IndexedDB, Konto bekommt HTTP, **genau ein Modus pro Seitenstart, kein Fallback-Pfad** (5 mechanische Aufrufstellen)

Integrationspunkte im Bestand: `boot-page.js`, `board.js`, `contacts.js`, `dashboard.js`, `settings.js`, `palette.js`, `guard.js`, `session.js`, `move.js`, `archive-logic.js`, `data-settings.js`, `export.js` (`magicMatches` exportieren), `scripts/serve.mjs` (`createStaticHandler`), `tools/check-deps.mjs`, `docs/hosting-headers.md`.

### Critical Pitfalls (aus PITFALLS.md)

1. **Gast- und Serverdaten vermischen sich (K1)** — Genau ein Modus pro Sitzung, getrennte DB-Namen, kein Catch-Fallback von `HttpRepository` auf IndexedDB, im Servermodus kein Cache und kein Offline-Schreiben. Test: Gast ruft nie `/api` auf, Wechsel Gast zu Konto verändert keine Daten.
2. **Cookie, Session und CSRF falsch (K3, K4, K5)** — Prod: `__Host-join_session; HttpOnly; Secure; SameSite=Lax; Path=/`, Dev ohne Präfix und `Secure` per Config (Safari-Falle auf `http://localhost`). Neue Session bei Login/Registrierung/Passwortwechsel, Logout löscht serverseitig, Token nur als SHA-256 gespeichert. CSRF: `Sec-Fetch-Site`/`Origin` auf **alle** unsicheren Methoden, JSON-only `Content-Type`, Test mit fremdem Origin und gültigem Cookie liefert 403. Test mit Prod-Konfiguration, nicht nur Dev.
3. **Halbes optimistisches Locking und Fractional-Index-Kollision (K6, K7)** — `UPDATE ... WHERE id AND version RETURNING`, Version nur serverseitig, Löschen versioniert, Move atomar in einer Transaktion, `COLLATE "C"` auf Sortierspalten, `Promise.all`-Concurrency-Tests gegen echtes Postgres.
4. **Authentifizierung ohne Objekt-Autorisierung, Mass Assignment, `SELECT *` (K8, K9)** — Default-deny auf `/api/*` mit Allowlist (`register`, `login`, `health`), Response-DTOs, nie `userId` aus Pfad/Body, Spaltenlisten aus Allowlist, `sql.unsafe` nie mit Nutzerdaten, Test: alle Routen ohne Cookie liefern 401.
5. **Import und Anhänge als Angriffsfläche (K2, M6)** — Eine Transaktion, Schema-Whitelist, Remap statt Original-IDs, Limits (Body-Limit schon im Parser, 5 MB, 10 pro Task), Magic Bytes, kein SVG, `nosniff` plus `default-src 'none'; sandbox` bei Auslieferung. Dazu: Polling stört Fokus/Screenreader (M4, M10), Logs ohne IP/E-Mail/Body (M9), Hash-DoS über Semaphore und Längenlimit (M2, M3).

## Implications for Roadmap

Sieben Phasen, relativ nummeriert (Phase 1 bis 7). Die globale Nummerierung legt der Roadmapper fest (v1.0 belegte 1 bis 7, eine Fortführung ab 8 ist naheliegend). Jede Phase endet mit einem harten Gate.

### Phase 1: Server-Fundament
**Rationale:** Alles Spätere baut darauf. Hier entstehen die Fehler, die später teuer sind (Collation, CRLF in SQL, Test-DB-Isolation, Cross-Origin-Dev).
**Delivers:** `server/` mit eigenem `package.json` und Lockfile (drei gepinnte Deps), `docker-compose.yml` (Postgres 18 dev und test, nur an `127.0.0.1`, benanntes Volume, Healthcheck, UTF8/Collation bewusst), `.env.example`, `.gitattributes` mit `eol=lf` für `*.sql`/`*.sh`/`*.yml`, Migrationsrunner (Checksumme, Advisory-Lock, vorwärts, Transaktion je Datei), `0001_init.sql` (Entitäten, `sort_key COLLATE "C"`, `UNIQUE ... WHERE is_done`, `change_log` plus Trigger), `config.mjs` mit Pflicht-Validierung (inkl. `REGISTRATION`), `createApp` mit `/api/health`, `hono/secure-headers`, zentralem Fehler-Mapping, `wire.js`, Logging-Konvention (keine Bodies, Cookies, IPs), `server/main.mjs` plus `createStaticHandler()` (same-origin), `check-deps`-Erweiterung, Test-DB-Gerüst (Schutzprüfung `_test`, serielle DB-Tests, Skip mit klarer Meldung ohne Docker), Engine `>=24.7`.
**Addresses:** Fundament für API-01. **Avoids:** M7, M8, M11, M12, M13, K3 (Same-Origin).

### Phase 2: PgEngine und Server-Repository
**Rationale:** Größtes technisches Risiko (Transaktionssemantik, Lock, Mapping, Trigger plus `ON CONFLICT`). Braucht weder HTTP noch Auth und liefert ein sauberes Signal, bevor Transportfehler mitspielen.
**Delivers:** `PgEngine` und Mapper, Contract-Suite direkt gegen `Repository + PgEngine`, Mehrnutzer-Concurrency-Tests (zwei parallele Updates mit gleicher Version genau ein Sieger, `Promise.all`-Moves mit eindeutiger Reihenfolge), Trigger-`change_log` mit `join.by` per `set_config`, Test dass `src/data/*` in Node importierbar bleibt.
**Uses:** `postgres.js`, `src/data/*` unverändert. **Avoids:** K6, K7, K9.

### Phase 3: Authentifizierung und Querschnitt-Middleware
**Rationale:** Auth gehört vor die Routen, damit jede Route hinter Default-deny entsteht (Auflösung des Reihenfolge-Widerspruchs). Klein genug, Engine-Phase nicht zu verzögern.
**Delivers:** `0002_auth.sql`, Argon2id (PHC-String, Dummy-Hash, Hash-Semaphore, Länge 8 bis 128, NFKC), Sessions (Token-Hash, Rotation, gleitend/absolut, Cleanup), Cookie-Konfiguration an einer Stelle, CSRF-Middleware, Default-deny, In-Memory-Rate-Limit pro IP und E-Mail (flüchtig, `TRUST_PROXY` konfigurierbar), Registrierung mit **`REGISTRATION=open|code|closed`**, `/api/auth/{signup,login,logout,password}`, `GET/PATCH/DELETE /api/auth/me`, `auth.test.mjs` (Fixation, Enumeration/Timing, 401-Abdeckung aller Routen, CSRF 403, Rate-Limit mit Produktivwerten, Prod-Cookie-Flags).
**Addresses:** API-02. **Avoids:** K3, K4, K5, K8, M1, M2, M3.

### Phase 4: REST-Routen, HttpRepository und Moduswechsel
**Rationale:** Erst hier existiert der Transport. Der gefährlichste Frontend-Eingriff (Moduswechsel, `moveTask` mit Version) passiert, solange der Rest noch ruhig ist.
**Delivers:** `entityRoutes`, Sonderrouten, Envelope mit Ereignissen, `snapshot` mit Cursor, Anhänge (roher Body, Body-Limit, Magic Bytes, `nosniff`, `bytea`), `0003_undo.sql` mit `undo_log` und TTL, `HttpRepository` und `http-client`, `openRepositoryFor` an den 5 Stellen, Composite-/`HttpAuthGateway`, `guard.js`/`session.js` mit nicht sensiblem Marker, 401-Behandlung mit `?next=` und Entwurfserhalt, `moveTask`/`archive-logic` mit `version`, Contract-Suite über HTTP (in-process mit injiziertem `fetch`) mit `caps`-Flags, Browser-Lauf als E2E, `replaceAll`/`clearAll` im Servermodus entschärft. Dies ist die größte Phase, sinnvolle Teilung in zwei Plan-Wellen: (a) Entitäten, Move, HttpRepository, Moduswechsel; (b) Anhänge und Undo.
**Addresses:** API-01, Kernziel gemeinsames Board. **Avoids:** K1, K8, K9, M6, m1, m2.

### Phase 5: Sync, Konflikte und Fehler-UX
**Rationale:** Setzt echte Nutzer (Phase 3) und Routen (Phase 4) voraus. Hier entscheidet sich die a11y-Qualität des Mehrnutzerbetriebs.
**Delivers:** `/api/changes`, `Poller` (5 s sichtbar, Pause bei `hidden`, sofortiger Abruf bei Fokus/`online`, Backoff, ein Request in Flight, Sequenz verwerfen), Echo-Filter, Puffern während Drag/Dialog/Eingabe, Schalter „Automatisch aktualisieren“ plus manuelles Aktualisieren, Statusanzeige „Zuletzt synchronisiert“ als Text, höchstens eine gebündelte höfliche Ansage, Konflikt-UX Stufe 1 (Move: Rollback, Neuladen, `role="status"`; Dialog: Eingabe bleibt, „Neu laden“ / „Meine Änderung erneut anwenden“; Lösch-Konflikt: Fokus nicht verlieren), typisierte Fehlercodes mit persistentem Banner und Retry, 429 mit Hinweis, bfcache/`no-store`, Mehr-Tab-Logout, Zwei-Context-E2E, axe auf allen neuen Zuständen.
**Addresses:** API-03. **Avoids:** M4, M5, M10, K7 (Frontend-Teil).

### Phase 6: Konto, Team-Identität und Datenübernahme
**Rationale:** Datenmodell-Folgen (FK-Strategie, Nutzer/Kontakt) wirken erst, wenn alles läuft, müssen aber vorher entschieden sein (siehe Gaps).
**Delivers:** `users.contact_id` mit bestätigter Verknüpfung, `created_by`/`updated_by` (siehe Gaps), Konto löschen (Passwortbestätigung, Sessions kaskadierend, `ON DELETE SET NULL`, Zuweisungen entfernen, Hinweis Export vorher), „Überall abmelden“, Merge-Import (`POST /api/import`: Vorschau, Remap, Name-Merge für Spalten/Labels, eine Transaktion, Limits, Ergebnismeldung `role="status"`), Gast-Daten nie automatisch hochladen, Export des Server-Boards (`join-export` v1), Moduskennzeichnung im Header („Gast, lokale Demo“ gegen „Team-Board“), neue i18n-Schlüssel DE/EN, Datenschutzerklärung und Hilfe für Server-Verarbeitung, Session-Cookie, Sichtbarkeit von Teamdaten, Löschfristen.
**Avoids:** K2, M9, m3.

### Phase 7: Härtung und Abnahme
**Rationale:** Querschnittsnachweise, die erst mit vollständigem System aussagekräftig sind.
**Delivers:** Aufräumjobs (Sessions, `undo_log`, `change_log`-Retention mit `reset: true`), Polling-Lasttest, `docs/hosting-headers.md` (Proxy, Sperrliste, Cache-Regeln), Server-E2E in CI, Lauf in Firefox und WebKit (`ALL_BROWSERS=1`) inklusive Cookie-Verhalten auf `localhost`, Log-Audit (keine IP/E-Mail/Body), CSP-Konsolenprüfung im Servermodus, Backup-Hinweis (`pg_dump`), Prod-Konfigurationstest für Cookies, Abgleich mit den Nachlauf-Punkten aus v1.0. Hosting und Deployment bleiben API-04.

### Phase Ordering Rationale

- **Engine vor Auth vor Routen:** Das Risiko sitzt in Transaktionssemantik und Mapping (Phase 2), Sicherheit muss vor der ersten Route stehen (Phase 3), erst dann entsteht Transport (Phase 4). Damit entfällt der Test-Bypass-Nutzer und die Contract-Suite liefert drei getrennte Signale (Engine, HTTP in-process, Browser).
- **Moduswechsel und `moveTask`-Version gemeinsam in Phase 4:** Es sind die invasivsten Änderungen am Bestand, mechanisch (5 Aufrufstellen) und durch die Contract-Suite abgesichert.
- **Sync nach Routen:** Der Poller braucht Cursor (Snapshot), Echo-Filter (Instanz-ID) und echte Mehrnutzer-Szenarien.
- **Konto/Import spät:** Schema-Konsequenzen (FK, `contact_id`) müssen entschieden sein, die UI braucht aber ein stabiles Board.
- **Parallelisierbar:** Auth-UI-Gerüst (Phase 3/4) und Poller-Gerüst (Phase 5) gegen Mocks; Migrationen 0002/0003 sind unabhängig von der Engine.

### Research Flags

Phasen, die vor der Planung eine kurze Recherche (`/gsd:plan-phase --research-phase <N>`) brauchen:
- **Phase 2:** Spike zu `postgres.js` (`sql.begin`, `set_config(..., true)`, `pg_advisory_xact_lock`, Trigger zusammen mit `INSERT ... ON CONFLICT`), Reihenfolge `#clearOtherDone` gegen den partiellen Unique-Index.
- **Phase 3:** `crypto.argon2` in der Ziel-LTS (Stabilitätsstufe, Fallback scrypt), Hono-Cookie/`getConnInfo` und `@hono/node-server` 2.x per Context7, aktuelle OWASP-Parameter, Safari-`Secure`-Cookies auf `localhost`.
- **Phase 4:** Welche Contract-Fälle hängen an handgebauten Snapshots (`cases.mjs` Z. 527 bis 590, `replaceAll`-Fälle)? Wo liest die UI Snapshot-Felder (nur `contacts/actions.js:34` bekannt)? `getRequestListener` in `@hono/node-server` 2.x.
- **Phase 5:** Konflikt- und Sync-Ansagen für Screenreader sind nicht standardisiert, gezielte UX-Recherche und manueller Test (NVDA, VoiceOver); Interaktion Poll und optimistische Updates.
- **Phase 6:** Merge-Import (Spalten-Zuordnung, `selfContactId`, Remap) und juristische Prüfung von Löschkonzept, Logs, Backups, Datenschutztexten.

Phasen mit Standardmustern (Recherche überspringen):
- **Phase 1:** Migrationsrunner, Docker Compose, Test-DB-Isolation sind etabliert.
- **Phase 7:** Reines Verifizieren und Dokumentieren.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Versionen am 2026-12-24 per `npm view` geprüft, Hono-Paket entpackt (CSRF-Befund im Quellcode belegt), Node-Doku und lokaler Test für `crypto.argon2`. MEDIUM bei Argon2-Parametern, Safari-Cookie auf `localhost`, Postgres-Major-Tag (nicht gegen Docker Hub geprüft). |
| Features | MEDIUM | Muster aus Domänenwissen (Trello, Planka, Linear u. a.), OWASP, NIST, WCAG. Keine Live-Quellenprüfung. WCAG-Kriterien selbst HIGH, Anwendung auf Sync-UX MEDIUM. |
| Architecture | MEDIUM-HIGH | Ist-Code gelesen (HIGH), Hono-Details per Context7 bestätigt, Schema-, Lock- und Polling-Entscheidungen sind Ableitungen (MEDIUM). |
| Pitfalls | MEDIUM | Etablierte OWASP- und Postgres-Muster, aber ohne Primärquellenabruf in dieser Session. Parameterwerte und Hono-Namen vor Einsatz prüfen. |

**Overall confidence:** MEDIUM-HIGH. Der technische Kurs ist klar und konsistent über vier unabhängige Dateien, Unsicherheit liegt bei Details, nicht bei der Richtung.

### Gaps to Address

- **Registrierungsmodus (Produktentscheidung):** Default für echte Instanzen festlegen (Empfehlung `code`), bevor Requirements für Phase 3 geschrieben werden.
- **Schema-Lücke Urheberschaft:** Das Architektur-Schema hat keine `created_by`/`updated_by`-Spalten (nur `change_log.by` als Instanz-ID). FEATURES braucht `updated_by` für die Meldung „von Anna verschoben“, Kontolöschung braucht `ON DELETE SET NULL` auf einer Urheberspalte. In Phase 1 oder 2 ergänzen (nullable `uuid` auf Nutzer) und mit dem Repository-Record abstimmen, sonst bricht der 1:1-Rückfall auf IndexedDB-Records.
- **`crypto.argon2` Stabilität:** Vor Festschreiben in Node-26-Doku nachsehen, Fallback scrypt bereithalten.
- **`@hono/node-server` 2.x API:** `getRequestListener`, `getConnInfo`, Serve-Optionen per Context7 verifizieren (Major-Wechsel).
- **Contract-Suite-Anpassung:** Betroffene Fälle (`caps`-Flags) sind noch nicht inventarisiert; erster Arbeitsschritt von Phase 4.
- **Session-Lebensdauern und Hash-Parameter:** Als Konfiguration anlegen, Werte in Requirements bestätigen, Hash-Dauer auf Zielhardware messen (Ziel 100 bis 300 ms, lokal ca. 29 ms bei m=19456, t=2, p=1).
- **Safari und `Secure`-Cookies auf `http://localhost`:** WebKit-E2E in Phase 7 mit Dev-Konfiguration ohne Präfix prüfen, ggf. lokales HTTPS.
- **Postgres-Major-Tag:** 18 vs. 17 gegen Docker Hub bestätigen und pinnen.
- **Sichtbarkeit von Kontaktdaten:** Alle Mitglieder sehen Namen/E-Mail aller Kontakte. In Datenschutzerklärung benennen, E-Mail nur im Detail anzeigen.
- **Rechtstexte:** 42 Platzhalter aus v1.0 bleiben offen (LEG-01/LEG-02); Server-Verarbeitung erweitert die Texte, juristische Prüfung bleibt Aufgabe außerhalb der Recherche.
- **Anhangsvolumen:** `bytea` gilt für Teamgröße. Revisit-Schwelle (mehrere GB) dokumentieren, bei Wachstum Objektspeicher hinter `attachment_blobs`.

## Sources

### Primary (HIGH confidence)
- `npm view` am 2026-12-24 — hono 5.0.5, @hono/node-server 2.1.13, postgres 4.3.0 und die abgelehnten Alternativen
- Hono-Paket 5.0.5 entpackt — vorhandene Middleware, `hono/csrf` prüft nur Formular-Content-Types
- Node-24-API-Doc und lokaler Test unter Node 26.1.0 — `crypto.argon2` ab 24.7.0
- Context7 `/honojs/hono` — CSRF-Optionen, Cookie-Optionen, `app.request`
- Repo-Stand — `src/data/*`, `src/app/auth/*`, `scripts/serve.mjs`, `tools/*`, `test/contract/*`, `docs/hosting-headers.md`, `.planning/PROJECT.md`

### Secondary (MEDIUM confidence)
- OWASP Cheat Sheets (Session Management, CSRF Prevention, Password Storage, Authentication, File Upload, Logging) — Muster, Parameterwerte vor Einsatz prüfen
- PostgreSQL-Dokumentation (Collation/ICU, Advisory Locks, `timestamptz`) — Fachwissen
- NIST SP 800-63B (Passwortlänge), WCAG 2.2 (2.2.1, 2.2.2, 2.4.3, 2.4.11, 3.3.1, 3.3.4, 3.3.8, 4.1.3)
- endoflife.date — Node 26 LTS seit 2026-10-28

### Tertiary (LOW confidence, vor Einsatz validieren)
- Konfliktmuster anderer Kanban-Tools (Trello, Planka, Focalboard, Linear, Notion) aus Domänenwissen
- DSGVO Art. 17/20/25, § 25 Abs. 2 TDDDG — juristische Prüfung steht aus
- Safari-Verhalten für `Secure`-Cookies auf `localhost`, Postgres-Docker-Tag

---
*Research completed: 2026-12-24*
*Ready for roadmap: yes (nach Entscheidung zum Registrierungsmodus)*
