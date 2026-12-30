# Phase 11: REST-API, HttpRepository und Moduswechsel - Context

**Gathered:** 2026-12-29
**Status:** Ready for planning
**Mode:** Autonom (Lauf Phasen 9–14). Smart-Discuss-Empfehlungen ohne Rückfrage übernommen ("Accept all"); Grundlage `research/ARCHITECTURE.md` (REST-Ressourcen, HttpRepository, Undo, Anhänge, Contract-Suite über HTTP), `research/PITFALLS.md` (K1, K6, K7, K8, M6, M10, m1, m2, m4), `research/SUMMARY.md` (Phase 4 „REST-Routen, HttpRepository und Moduswechsel“), 09-CONTEXT.md, 10-CONTEXT.md. Alle Entscheidungen stehen zusätzlich als Info in `.planning/MORNING-CHECKS.md` (Abschnitt Phase 11).

<domain>
## Phase Boundary

Server: Entitäten-Routen für Tasks, Spalten, Labels, Kontakte und Anhänge hinter der bestehenden Session-/CSRF-Middleware (Default-deny aus Phase 10), Sonderrouten (Move, Erledigt-Spalte, Seed, Snapshot, Meta), Schreib-Envelope `{ data, events }`, zentrales Fehler-Mapping über ein geteiltes `src/data/wire.js`, Undo über `undo_log`/`undo_blobs` (neue Migration), Anhänge als roher Body mit Größenlimit und Magic-Byte-Prüfung. Frontend: `HttpRepository` + `http-client` mit gleicher Oberfläche wie `Repository`, `openRepositoryFor(account)` an allen Aufrufstellen, genau eine Datenquelle pro Seitenstart (Gast = IndexedDB, Konto = HTTP), `moveTask` immer mit `version` und Rollback bei Konflikt, Sitzungsablauf mit Rückkehr und Entwurfserhalt (AUTH-14). Tests: Contract-Suite über HTTP (in-process) plus ein Browser-Lauf, Zwei-Nutzer-E2E, Gast-ohne-`/api`- und Konto-ohne-IndexedDB-Nachweis.

Requirements: SYNC-01, SYNC-03, SYNC-07, SYNC-08, SYNC-09, AUTH-14.

Nicht in dieser Phase: `/api/changes`, Poller, Echo-Filter, Änderungshinweis, vollständige Konflikt-UX im Task-Dialog, Offline-/Fehlerbanner (Phase 12: SYNC-02, -04, -05, -06); eigener Kontakt bei Registrierung, Import/Export des Server-Boards, Konto löschen, Entschärfung von „Alle Daten löschen“/„Ersetzen“ als fertige UI (Phase 13: ACC-01 bis ACC-06); Aufräum-Härtung, Cross-Browser-Abnahme (Phase 14).

</domain>

<decisions>
## Implementation Decisions

### REST-Vertrag und Transport
- Routenschnitt exakt nach der Tabelle „REST-Ressourcen“ in ARCHITECTURE.md: generische `entityRoutes(entity)` für `list/get/create/update/delete/restore` (`GET/POST /api/{tasks,columns,labels,contacts}`, `GET/PATCH/DELETE /api/X/:id`, `POST /api/X/:id/restore`, `POST /api/X/restore-record`), Sonderrouten `POST /api/tasks/:id/move`, `POST /api/columns/:id/move`, `PUT /api/columns/done-column`, `POST /api/columns/seed`, `GET /api/snapshot`, `GET/PUT /api/meta/:key` (Allowlist). Routen sind dünn: Body ungeprüft an das Repository, Validierung nur in `normalizeCreate`/`normalizePatch`.
- Pro Request `new Repository(new PgEngine(sql, { by: instanceId }), { now, uuid })` (Muster aus Phase 9); `instanceId` kommt aus dem Header `X-Join-Instance` (UUID-Format geprüft, sonst serverseitig erzeugt).
- Lesen liefert nackte Ressourcen, Schreiben den Envelope `{ data, events: [{ entity, op, id }] }`; der Client dispatcht die Ereignisse als `remote: false` (Contract-Suite prüft exakte Ereignisse inkl. Kaskaden).
- Fehler über neues, DOM-freies `src/data/wire.js` (`errorToWire`/`wireToError`), von Server und Client importiert: `NOT_FOUND` 404, `CONFLICT` 409 (mit `currentVersion`/`reason`), `VALIDATION` 422 (mit `fields`), `QUOTA` 413, `UNAUTHENTICATED` 401, Datenbank weg 503 `STORAGE_UNAVAILABLE`, unbekannt 500 ohne Details. Netzwerkfehler (`fetch` wirft, Timeout) → `StorageUnavailableError('unavailable')`, kein Rückfall.
- Client-IDs bei `create` erlaubt (UUID-Format geprüft), zweite Anlage mit gleicher ID → 409 `exists`. Zeitstempel und `version` vergibt ausschließlich der Server.
- Alle `/api`-Antworten `Cache-Control: no-store` (Ausnahme Anhangs-Content). JSON-Body-Limit für Entitäten-Routen 256 KB (Planner darf nach Messung anpassen), ungültiges JSON → 400 ohne Stacktrace.
- `GET /api/snapshot` liefert bereits jetzt einen `cursor` (aktuelles `max(seq)` aus `change_log`, im selben REPEATABLE-READ-Tx), damit Phase 12 ohne Vertragsbruch anknüpft. `/api/changes` selbst kommt erst in Phase 12.

### Verschieben, Konflikt und Undo
- `moveTask` wird im Frontend immer mit `version` aufgerufen (`src/board/move.js:172` ergänzen, `archive-logic.js` bleibt mit `version`). Der Server berechnet die Position aus `beforeId`/`afterId` unter dem globalen Schreib-Lock (Repository-Logik unverändert), nie aus einem Client-Schlüssel. Move ist ein einziger atomarer Request.
- Move prüft die Task-Version (wie Feld-Updates). Bei 409: bestehender Rollback in `move.js`, Board neu laden, Fokus bleibt auf derselben Karte, Ansage über die bestehende Live-Region („Verschieben nicht möglich, die Aufgabe wurde inzwischen geändert“). Die ausgebaute Konflikt-UX (Dialog-Varianten, Banner) folgt in Phase 12.
- Undo: Hard Delete + neue Migration `0006_undo.sql` mit `undo_log` (`id uuid`, `user_id`, `entity`, `record_id`, `snapshot jsonb`, `created_at`) und `undo_blobs` (`undo_id`, `attachment_id`, `data bytea`), im selben Tx wie das Löschen geschrieben. `DELETE` antwortet mit Snapshot-DTO (ohne Bytes) plus `undoId`; `restoreDeleted(snapshot)` schickt nur `undoId`. Token wird nicht verbraucht (zweiter Restore → `CONFLICT/exists` wie in der Contract-Suite). TTL 24 h, Bereinigung beim Start und stündlich prozessintern. Nur der löschende Nutzer darf wiederherstellen (fremd → 404).
- Klare Meldungen statt stiller Fehler: Löschen eines bereits von anderen gelöschten Elements (404) → Toast „wurde bereits von jemand anderem gelöscht“ und Board neu laden; Undo nach abgelaufenem/unbekanntem Token (404) bzw. bei Konflikt (409) → eigene, verständliche Meldung per Live-Region. Texte DE/EN.

### Anhänge auf dem Server
- `POST /api/attachments?taskId=&name=&id=` mit rohem Body (`Content-Type: image/jpeg|png|webp`), kein multipart. Größenlimit über `hono/body-limit` vor dem Einlesen (`config.uploadMaxBytes` aus `UPLOAD_MAX_BYTES`, Default 5 MB, plus kleiner Puffer), Überschreitung → 413 `QUOTA`. Anzahl pro Task (`UPLOAD_MAX_PER_TASK`, Default 10) prüft das Repository bzw. die Route.
- Typprüfung serverseitig über Magic Bytes (`magicMatches` aus `src/data/export.js` exportieren und wiederverwenden) gegen die Typ-Allowlist `ATTACHMENT_TYPES`; Abweichung zwischen deklariertem Typ und Magic Bytes → 422 `VALIDATION`. Kein SVG. Der Server rechnet keine Bilder um (EXIF-Bereinigung bleibt Client-Pipeline, im Datenschutztext Phase 13 erwähnen).
- `GET /api/attachments?taskId=` liefert nur Metadaten über einen bytes-freien Weg (Phase-9-Info umgesetzt); `GET /api/attachments/:id/content` liefert die Bytes nur mit gültiger Sitzung, mit `Content-Type` aus der DB, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, `Cache-Control: private, max-age=31536000, immutable`.
- `HttpRepository.attachments.list` lädt die Bytes parallel zu `Blob`s (UI-Parität mit `src/task/attachments.js`); Lazy-Blobs sind spätere Optimierung. Löschen des Tasks entfernt Anhänge vollständig (FK-Kaskade auf `attachments`/`attachment_blobs`; nur die Undo-Kopie in `undo_blobs` bleibt bis zum TTL-Ablauf) – per Test belegt.

### Moduswechsel und Sitzungsablauf
- Neues `src/data/open-for-account.js`: `openRepositoryFor(account)` → Gast: `openRepository('guest'…)` wie bisher (IndexedDB), Konto mit `mode: 'server'`: `createHttpRepository()`. Ersetzt `openRepository(account.id)` in `board.js`, `contacts.js`, `dashboard.js`, `settings.js`, `palette.js` (mechanisch). Der Modus wird einmal pro Seitenstart bestimmt (Marker `mode: 'server'` + `/api/auth/me`), nie zur Laufzeit gewechselt; kein `catch`, das auf IndexedDB ausweicht. Ist der Server nicht erreichbar, greift die bestehende `serverUnreachable`-Logik (Hinweis statt lokalem Rückfall).
- Nachweise (E2E): Gast-Modus mit Netzwerk-Routing, das jeden `/api`-Request als Fehler wertet; Server-Modus prüft, dass keine `join-*`-IndexedDB geöffnet/angelegt wird (`indexedDB.databases()` vor/nach); Wechsel Gast → Konto → Gast verändert keine Daten auf beiden Seiten.
- Bestehende lokale IndexedDB-Daten, die Server-Konten über die Phase-10-Brücke angelegt haben, werden weder gelesen noch migriert noch gelöscht (Entwicklungsstand, keine echten Nutzer). Übernahme bei Bedarf später über Export/Import (Phase 13).
- Standardspalten: Beim ersten Server-Boot ruft die Seite `seedColumns` idempotent (über `meta.seeded`), damit das gemeinsame Board nie spaltenlos ist. Kein Demo-Seed im Server-Modus (Demo bleibt Gast-Feature).
- Datenbereich in `/settings` im Server-Modus: „Ersetzen“-Import und „Alle Daten löschen“ ausgeblendet; `HttpRepository.replaceAll`/`clearAll` werfen `VALIDATION` mit `reason: 'unsupported'`, es gibt keine Server-Routen dafür. Export/Import für das Server-Board folgt in Phase 13 (ACC-02, -03, -05).
- AUTH-14: Jede 401-Antwort → `HttpRepository.markClosed('unauthenticated')` → `bootPage` sichert einen offenen Dialog-Entwurf (nur Formularfelder des Task-/Kontakt-Dialogs, keine Anhangs-Bytes) in `sessionStorage` (pro Pfad, tab-gebunden), löscht den Server-Marker und leitet per `location.replace` auf `/login?next=<Pfad+Query>&reason=expired`. Login zeigt einen höflichen Hinweis (`role="status"`, DE/EN „Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.“) und leitet nach Erfolg über `safeNext` zurück (nur same-origin-Pfade). Die Seite öffnet den Dialog wieder (Deep-Link `?task=` existiert), setzt den Entwurf ein, sagt „Entwurf wiederhergestellt“ an und löscht den `sessionStorage`-Eintrag. Bei Abbruch/anderem Konto wird der Entwurf verworfen.

### Tests
- Contract-Suite über HTTP in-process: neuer Runner (z. B. `server/test/contract-http.db.test.mjs`) importiert `test/contract/cases.mjs`, `create()` setzt die Test-DB zurück, baut `createApp` und einen `HttpRepository` mit injiziertem `fetch` (Cookie + `Sec-Fetch-Site: same-origin` per Test-Helfer, Nutzer/Session direkt in der DB). Fälle nur über Fähigkeits-Flags (`caps`) anpassen: handgebaute Snapshots an `restoreDeleted` (cases.mjs ab Z. 527) laufen über die `undoId`-Variante bzw. werden für HTTP übersprungen; `replaceAll`/`clearAll`-Fälle für HTTP übersprungen. Die Fälle selbst bleiben unverändert; Research inventarisiert die betroffenen Fälle.
- Ein Browser-Lauf der Contract-Suite als Server-E2E (Port 4174, Playwright-Server-Projekt aus Phase 10) mit echtem Cookie, CSRF-Headern und Blob-Übertragung.
- Zwei-Nutzer-E2E (zwei Browser-Kontexte): beide sehen dasselbe Board, Anlegen/Bearbeiten/Löschen sichtbar nach Neuladen; paralleles Update mit gleicher Version → genau ein Sieger.
- Default-deny-Test aus Phase 10 deckt alle neuen Routen automatisch ab (ohne Cookie 401).

### Claude's Discretion
- Dateiaufteilung unter `server/routes/` (z. B. `entities.mjs`, `attachments.mjs`, `undo.mjs`), Name/Nummer der Undo-Migration (nächste freie: 0006), interne Struktur von `http-client.js`, genaue Timeout-Werte des Clients, Plan-Wellen-Schnitt (Empfehlung Research: (a) Entitäten, Move, HttpRepository, Moduswechsel; (b) Anhänge, Undo, AUTH-14), Form des `RepositoryApi`-Typedefs für `tsc`.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/data/repository.js` (gesamte Fachlogik inkl. `delete()`-Snapshot, `restoreDeleted`, Fractional Index), `schema.js`, `errors.js`, `export.js` (`magicMatches`, `ATTACHMENT_TYPES`), `index.js` (`openRepository`).
- `server/db/pg-engine.mjs`, `mappers.mjs`, `pg-errors.mjs`, `pool.mjs`; `server/migrations/0002_entities.sql` (Entitäten inkl. `change_log`-Trigger), `0005_auth.sql`.
- `server/middleware/session.mjs`, `csrf.mjs`, `errors.mjs`, `rate-limit.mjs`; `server/routes/auth.mjs` als Routenvorbild; `server/app.mjs` (`createApp`).
- `server/test/contract-pg.test.mjs` und `server/test/helpers/test-db.mjs` als Vorbild für den HTTP-Runner; `test/contract/cases.mjs`, `test/contract/browser-runner.mjs`.
- `src/app/auth/http-gateway.js` (401-Behandlung, `clearSession`), `server-mode.js` (`detectServerMode`, `serverUnreachable`), `session.js` (Marker mit `mode: 'server'`, `safeNext`).
- `src/task/dialog.js` (`dirty()`-Logik, Dirty-Schutz), `src/board/move.js` (optimistischer Move mit Rollback), Live-Region/Toast aus v1, Deep-Link `?task=`.

### Established Patterns
- Hono-App per `createApp({ sql, config, store, hasher })`, Tests per `app.request(...)` ohne Netzwerk; Fehlerantwort `{ error: { code } }`.
- Migrationen nummeriert mit gesperrten Checksummen; nächste Nummer 0006.
- Repository pro Aufruf mit eigener `by`-Instanz; globaler Advisory-Lock serialisiert Schreib-Tx (Commit-Reihenfolge = `seq`).
- Frontend: Vanilla ES-Module, i18n-Schlüssel DE/EN mit identischen Mengen (Test), kein `innerHTML` mit Servertexten, `html[data-ready]` als Boot-Signal für E2E.
- Server-E2E in eigener Playwright-Konfiguration (Port 4174), Wegwerf-DB per `globalTeardown`.

### Integration Points
- `openRepository(account.id)` an 5 Stellen: `src/pages/board.js:19`, `contacts.js:9`, `dashboard.js:74`, `settings.js:34`, `src/app/palette.js:214`.
- `src/board/move.js:172` (`moveTask` ohne `version`), `src/task/archive-logic.js:54`.
- `src/app/contacts/actions.js:34` (reicht den Snapshot an `restoreDeleted` durch), Delete-Queue/Undo-Toast.
- `src/app/data-settings.js:179` (`replaceAll`), `src/app/data-actions.js:14` (`clearAll`).
- `src/app/boot-page.js` (Reaktion auf `closed`/`unauthenticated`, Redirect), `src/pages/login.js` (Hinweis `reason=expired`, `safeNext`).
- Phase 12 hängt Poller an `instanceId`, Envelope-Ereignisse und den Snapshot-`cursor`.

</code_context>

<specifics>
## Specific Ideas

Research-Flag (aus ROADMAP): Inventur der Contract-Fälle mit handgebauten Snapshots und `replaceAll`/`clearAll` (`caps`-Flags), Stellen in der UI, die Snapshot-Felder lesen (bisher nur `contacts/actions.js:34` bekannt), `getRequestListener` und Body-Limit-Verhalten in `@hono/node-server` 2.2.0 / `hono` 5.0.5 (roher Body, Abbruch vor dem Einlesen), Verhalten von `<img>`/`Blob`-URLs für Anhangs-Content unter CSP `default-src 'self'`.

Der Server-Modus soll sich „wie das lokale Board“ anfühlen: keine sichtbaren Ladezustände bei normalen Aktionen außer dort, wo Latenz sie erzwingt (Buttons während laufender Requests sperren statt Doppel-Submit).

</specifics>

<deferred>
## Deferred Ideas

- `/api/changes`, Poller, Echo-Filter, Änderungshinweis, Konflikt-Dialog „Neu laden / Meine Änderung erneut anwenden“, Offline-/Fehlerbanner → Phase 12.
- Export/Import des Server-Boards, eigener Kontakt bei Registrierung, Konto löschen, finale UI für „Alle Daten löschen“/„Ersetzen“ im Server-Modus, Bereinigung alter Brücken-IndexedDBs → Phase 13.
- Lazy-Laden von Anhangs-Blobs (nur Metadaten + URL in der Liste) → spätere Optimierung.
- Undo-/Sitzungs-Aufräum-Härtung, Cross-Browser-Lauf → Phase 14.

</deferred>
