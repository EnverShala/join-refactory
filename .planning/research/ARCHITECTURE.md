# Architektur: Backend-Integration (v2.0)

**Domain:** Kanban-Task-Manager, Vanilla-MPA, Backend nachrüsten (Hono + PostgreSQL)
**Researched:** 2026-12-24
**Gesamtvertrauen:** MEDIUM-HIGH. Der Ist-Stand ist aus dem Code gelesen (HIGH). Hono-Details (`csrf`, Cookie-Optionen, `app.request`) per Context7 bestätigt. Node 26.1 hat `crypto.argon2` lokal geprüft. Der Rest sind Architekturentscheidungen aus der Codeanalyse (MEDIUM).

## Kernaussage

Das v1-Design trägt: `Repository` (`src/data/repository.js`) enthält die gesamte Fachlogik (Validierung, Versionen, Fractional Index, Kaskaden, Delete-Snapshot, Ereignisse) und spricht nur das schmale `Engine`-Interface (`tx(storeNames, mode, fn)` mit `StoreApi`: `get/put/delete/clear/getAll/getAllByIndex`). `schema.js`, `errors.js`, `fractional-index.js` und `repository.js` haben keine Browser-Globals und laufen in Node (die Memory-Engine-Tests beweisen es).

**Empfehlung (opinionated): Die Fachlogik wird nicht auf dem Server neu geschrieben.** Der Server instanziiert dasselbe `Repository` über einer neuen `PgEngine`. Der Browser nutzt eine neue `HttpRepository`-Fassade mit derselben öffentlichen Oberfläche. Damit ist Verhaltensgleichheit (Fehlercodes, Ereignisse, Kaskaden, Undo) per Konstruktion gegeben, und die vorhandene Contract-Suite deckt sie dreifach ab (Memory, IndexedDB, Postgres direkt, HTTP).

```
Browser (Mitglied)                                Server (Node, Hono)
 Seiten (board.js ...)                             /api/*  (Hono, Sessions, CSRF)
   │ openRepositoryFor(account)                      │ pro Request: new Repository(new PgEngine(sql, by))
   ├─ Gast ──► Repository + IdbEngine (unverändert)  │ Validierung/Versionen/Kaskaden = src/data/*.js (geteilt)
   └─ Mitglied ► HttpRepository ── fetch /api ──────►│ PgEngine ── postgres.js ──► PostgreSQL
        ▲  Poller (GET /api/changes?since=N) ◄───────┘   Trigger → change_log
        └─ dispatchEvent('change', {remote:true})  ← bestehende Controller laden neu
```

## Neu vs. geändert (Integrationspunkte)

| Datei / Bereich | Status | Änderung |
|---|---|---|
| `src/data/http-repository.js` | **neu** | Fassade mit gleicher Oberfläche wie `Repository` (siehe unten) |
| `src/data/http-client.js` | **neu** | `fetch`-Wrapper: JSON, Fehlerabbildung auf `errors.js`, `X-Join-Instance`-Header, 401-Behandlung |
| `src/data/wire.js` | **neu** | Geteilte Wire-Typen: Fehler-DTO (`errorToWire`/`wireToError`), `AttachmentMeta`, Envelope `{data, events}`. Von Server und Client importiert, DOM-frei |
| `src/data/poller.js` | **neu** | Hintergrundabfrage, erzeugt `change`-Ereignisse mit `remote: true` |
| `src/data/open-for-account.js` | **neu** | `openRepositoryFor(account)`: `isGuest` → `openRepository('guest')`, sonst `createHttpRepository()` |
| `src/app/auth/http-gateway.js` | **neu** | `AuthGateway` gegen `/api/auth/*` (+ `changePassword`, `deleteAccount`) |
| `src/app/auth/composite-gateway.js` | **neu** | Gast → `LocalAuthGateway`, Konto → `HttpAuthGateway`; `currentAccount()` fragt zuerst `/api/auth/me` |
| `src/app/boot-page.js` (Z. 10, 72) | geändert | `createAuthGateway` aus dem Composite statt `local-gateway.js` |
| `src/pages/board.js:19`, `contacts.js:9`, `dashboard.js:74`, `settings.js:30`, `src/app/palette.js:214` | geändert | `openRepository(account.id)` → `openRepositoryFor(account)` (5 Stellen, mechanisch) |
| `src/boot/guard.js`, `src/app/auth/session.js` | geändert | Der klassische Guard liest einen Client-Marker. Für Serverkonten ein nicht sensibler Marker (`kind: 'server'`); maßgeblich bleibt `/api/auth/me`. Jedes 401 löscht den Marker und leitet zu `/login?next=` |
| `src/board/move.js:139`, `src/task/archive-logic.js:54` | geändert | `moveTask` immer mit `version` aufrufen (Revisit-Punkt aus PROJECT.md); bei `CONFLICT` bestehendes Rollback plus Neuladen |
| `src/app/data-settings.js`, `data-actions.js` | geändert | `replaceAll`/`clearAll` sind im Servermodus gefährlich (siehe Pitfalls); Import wird zu "Zusammenführen", Löschen nur mit Warnung "für alle" |
| `src/data/repository.js` | **unverändert** (Kern), kleine Ergänzungen | `moveTask`-Versionspflicht bleibt optional; ggf. `isBlob`-Prüfung bleibt Node-tauglich (Node hat globales `Blob`) |
| `src/data/export.js` | geändert | `magicMatches` exportieren, damit der Server Anhänge gegen Magic Bytes prüft |
| `scripts/serve.mjs` | geändert | Handler exportieren (`createStaticHandler`), siehe "Auslieferung" |
| `tools/check-deps.mjs` | geändert | `server/package.json` getrennt prüfen (Prod-Allowlist: `hono`, `@hono/node-server`, `postgres`), Root bleibt ohne Runtime-Deps |
| `docs/hosting-headers.md` | geändert | `location /api/` Proxy, `server`-Verzeichnis sperren, Cache-Regeln für API |
| `server/**` | **neu** | siehe Ordnerstruktur |
| `docker-compose.yml`, `.env.example` | **neu** | Postgres dev (5432) und test (eigener Port/DB) |
| `test/contract/cases.mjs` | geändert (klein) | Fähigkeits-Flags, siehe "Contract-Suite über HTTP" |

## Ordnerstruktur

```
server/
  package.json            # eigene Deps: hono, @hono/node-server, postgres (exakt gepinnt); eigenes Lockfile
  main.mjs                # Prozess: http.Server, /api/* → Hono, sonst statischer Handler (Dev)
  app.mjs                 # createApp({ sql, config }) → Hono (auch von Tests per app.request genutzt)
  config.mjs              # Env (DATABASE_URL, PORT, COOKIE_SECURE, REGISTRATION=open|closed|code, ...)
  db/
    pool.mjs              # postgres.js-Instanz
    migrate.mjs           # nummerierte .sql-Dateien, schema_migrations, Advisory-Lock
    pg-engine.mjs         # Engine-Implementierung (Mapper Row ↔ Record)
    mappers.mjs
  migrations/
    0001_init.sql         # Entitäten, Indizes, change_log + Trigger
    0002_auth.sql         # users, sessions
    0003_undo.sql         # undo_log, undo_blobs
  middleware/             # session.mjs, csrf.mjs, errors.mjs, rate-limit.mjs
  auth/                   # password.mjs (argon2/scrypt), sessions.mjs
  routes/                 # auth, entities (columns/labels/contacts/tasks), attachments, changes, meta, snapshot, import
  test/                   # oder unter test/server/ im Root (siehe unten)
```

**Geteilter Code:** Der Server importiert direkt `../src/data/{repository,schema,errors,fractional-index,wire,export}.js`. Kein Kopieren, kein `shared/`-Umzug (verhindert Churn in 502 Tests). Regel: Alles unter `src/data/` bleibt DOM-frei. `test/unit` bekommt einen Test, der prüft, dass diese Module in Node ohne Globals außer `Blob`/`crypto` importierbar sind. Der Server-Container kopiert `server/` plus `src/data/`. `check-deps` scannt `src/**/*.js` auf Importe; `server/` liegt außerhalb und darf Pakete importieren, die über `server/package.json` laufen.

Typen: JSDoc-Typedefs (`Task`, `Column`, `Label`, `Contact`, `Attachment`, `DeleteSnapshot`, `ChangeDetail`) existieren in `repository.js`. Server und `wire.js` verweisen per `import('...').Task`. Optional `tsc --noEmit --checkJs` über beide Bäume. MCP (v3) übernimmt dieselben Typen.

## Komponentengrenzen

| Komponente | Verantwortung | Spricht mit |
|---|---|---|
| `HttpRepository` | Repository-Oberfläche im Browser, Ereignisse, Fehlerabbildung, Anhang-Blobs | `http-client`, `poller` |
| `Poller` | Änderungen holen, deduplizieren, `change`-Ereignisse | `http-client`, `HttpRepository` |
| Hono-Routen | HTTP ↔ Repository-Aufruf, Statuscodes, Envelope | Session-Middleware, `Repository` |
| Server-`Repository` | Fachlogik (geteilter Code) | `PgEngine` |
| `PgEngine` | Transaktion, Advisory-Lock, Row-Mapping | PostgreSQL |
| Auth-Modul | Registrierung, Login, Sessions, Passwort | `users`, `sessions` |
| `change_log` + Trigger | Änderungsfeed für Polling | PostgreSQL, `/api/changes` |

## PgEngine (Herzstück)

`tx(storeNames, mode, fn)` öffnet `sql.begin()`. Für `readwrite` zuerst `pg_advisory_xact_lock(<konstante>)`, für `readonly` `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY` (konsistenter `exportSnapshot`). Jeder `StoreApi` bildet auf eine Tabelle ab (`get`, `put` als `INSERT ... ON CONFLICT (id) DO UPDATE`, `delete`, `clear`, `getAll`, `getAllByIndex('byColumn'|'byOrder'|'byTask')`).

Warum ein globaler Schreib-Lock: Das Repository liest und schreibt im Tx (Versionsprüfung, Fractional-Index-Nachbarn, Erledigt-Invariante, Kaskaden). IndexedDB serialisiert überlappende readwrite-Tx. Der Advisory-Lock liefert dieselbe Semantik ohne Serialisierungsfehler und Retry-Schleifen. Für ein Team-Board (wenige Schreibvorgänge pro Sekunde) ist das unkritisch. Er ist außerdem Voraussetzung für eine korrekte Polling-Reihenfolge (siehe Änderungserkennung). Alle Schreibwege der Anwendung MÜSSEN durch die Engine laufen (auch spätere MCP-Tools über die REST-API).

Mapping: `order` heißt in SQL `sort_key text COLLATE "C"` (Pflicht, siehe Pitfalls). Zeitstempel `timestamptz` ↔ ISO-String (`toISOString()`, ms-genau, passt zu `ISO_RE` der Contract-Suite). `getAll` auf `tasks` lädt alles (Limit der App: 20 000 pro Entität laut `EXPORT_LIMITS`). Für Team-Größe in Ordnung. Spätere Optimierung nur über das Engine-Interface.

## DB-Schema aus den Entitäten

Gemeinsames Board: keine `board_id`. Eine Instanz = ein Board (Out of Scope: mehrere Boards).

```sql
-- 0001_init.sql (Skizze)
CREATE TABLE columns (
  id uuid PRIMARY KEY, title text NOT NULL, sort_key text COLLATE "C" NOT NULL,
  is_done boolean NOT NULL DEFAULT false, wip_limit int CHECK (wip_limit BETWEEN 1 AND 99),
  version int NOT NULL, created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL);
CREATE UNIQUE INDEX columns_one_done ON columns (is_done) WHERE is_done;      -- Invariante WR-04 auch in der DB
CREATE INDEX columns_order ON columns (sort_key);
CREATE TABLE labels   (id uuid PRIMARY KEY, name text NOT NULL, color text NOT NULL, version int NOT NULL, created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL);
CREATE TABLE contacts (id uuid PRIMARY KEY, name text NOT NULL, email text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '', version int NOT NULL, created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL);
CREATE TABLE tasks (
  id uuid PRIMARY KEY, title text NOT NULL, description text NOT NULL DEFAULT '',
  column_id uuid NOT NULL REFERENCES columns(id), sort_key text COLLATE "C" NOT NULL,
  priority text NOT NULL CHECK (priority IN ('urgent','medium','low')), due_date date, archived boolean NOT NULL DEFAULT false,
  label_ids uuid[] NOT NULL DEFAULT '{}', assignee_ids uuid[] NOT NULL DEFAULT '{}', subtasks jsonb NOT NULL DEFAULT '[]',
  version int NOT NULL, created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL);
CREATE INDEX tasks_column_order ON tasks (column_id, sort_key);
CREATE TABLE attachments (id uuid PRIMARY KEY, task_id uuid NOT NULL REFERENCES tasks(id), name text NOT NULL, type text NOT NULL, size int NOT NULL, version int NOT NULL, created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL);
CREATE TABLE attachment_blobs (attachment_id uuid PRIMARY KEY REFERENCES attachments(id) ON DELETE CASCADE, data bytea NOT NULL);
CREATE TABLE meta (key text PRIMARY KEY, value jsonb);
CREATE TABLE change_log (seq bigserial PRIMARY KEY, entity text NOT NULL, id uuid NOT NULL, op char(1) NOT NULL, by text, at timestamptz NOT NULL DEFAULT now());
```

Entscheidungen:
- **`label_ids`/`assignee_ids` als `uuid[]` ohne FK** statt Join-Tabellen. Das Array bewahrt die Reihenfolge (das `restoreDeleted` setzt Zuweisungen an alter Position zurück), spiegelt das Record 1:1, und die Integrität sichert `checkTaskRefs` im Tx unter dem Advisory-Lock. GIN-Index nachrüsten, falls MCP später nach Label filtert. Revisit, wenn Fremdschreiber an der Engine vorbei entstehen.
- **`UNIQUE ... WHERE is_done`** macht die "höchstens eine Erledigt-Spalte"-Invariante zum DB-Constraint. Achtung: `#clearOtherDone` muss vor dem `put` laufen (tut es), sonst kurzzeitige Verletzung.
- `attachment_blobs` getrennt: Metadaten-Listen ziehen nie Bytes. Ein Task-Löschen löscht Anhänge durch das Repository (die Blobs fallen per Cascade mit).
- `users` (`id uuid`, `email_norm text UNIQUE`, `email`, `name`, `password_hash text`, `contact_id uuid NULL`, `created_at`), `sessions` (`token_hash bytea PK`, `user_id`, `created_at`, `last_seen`, `expires_at`, `remember bool`). `meta.selfContactId` ist im Mehrbenutzerbetrieb **pro Nutzer** und liegt deshalb in `users.contact_id`. `HttpRepository.meta.get/set('selfContactId')` geht an `/api/auth/me`; globale Schlüssel (`seeded`, `labelsSeeded`) in `meta`, mit Allowlist. `persist`/`demoSeeded` sind Gast-Themen und entfallen serverseitig.

## REST-Ressourcen (1:1 zu den Repository-Methoden)

Lesen liefert nackte Ressourcen. Schreiben liefert den Envelope `{ "data": ..., "events": [{entity, op, id}] }`. Grund: Die Contract-Suite prüft die exakten Ereignisse inklusive Kaskaden (`cases.mjs` Z. 241-305, 431-436, 538-544). Der Server liefert die Liste, die das Repository ohnehin berechnet, und der Client dispatcht sie als `remote: false`. (Alternative "Kaskaden erst beim nächsten Poll" bricht die Contract-Fälle und verzögert die UI.) Für MCP gilt: `data` lesen, `events` ignorieren.

| Repository-Aufruf | HTTP |
|---|---|
| `X.list(filter)` | `GET /api/{columns,labels,contacts,tasks}` (`?columnId=`), `GET /api/attachments?taskId=` (nur Metadaten) |
| `X.get(id)` | `GET /api/X/:id` |
| `X.create(input)` | `POST /api/X` (Client-`id` erlaubt, bleibt idempotenz-fähig: zweite Anlage → 409 `exists`) |
| `X.update(id, {…, version})` | `PATCH /api/X/:id` (`version` im Body, wie im Repository) |
| `X.delete(id, {version, moveTasksTo})` | `DELETE /api/X/:id?version=&moveTasksTo=` → Envelope mit Snapshot-DTO und `undoId` |
| `X.restoreDeleted(snapshot)` | `POST /api/X/:id/restore` mit `{ undoId }` |
| `X.restore(record)` | `POST /api/X/restore-record` (Import/Sonderfälle, validiert wie lokal) |
| `moveTask(id, {columnId, beforeId, afterId, version})` | `POST /api/tasks/:id/move` |
| `moveColumn(id, …)` | `POST /api/columns/:id/move` |
| `setDoneColumn(id|null)` | `PUT /api/columns/done-column` `{ id }` |
| `seedColumns(specs)` | `POST /api/columns/seed` (idempotent über `meta.seeded`) |
| `attachments.create({taskId,name,blob})` | `POST /api/attachments?taskId=&name=&id=` mit **rohem Body** (`Content-Type: image/*`), kein multipart |
| Anhang-Bytes | `GET /api/attachments/:id/content` |
| `exportSnapshot()` | `GET /api/snapshot` (JSON ohne Bytes) plus Inhalte einzeln |
| `meta.get/set` | `GET/PUT /api/meta/:key` (Allowlist), `selfContactId` über `/api/auth/me` |
| Änderungen | `GET /api/changes?since=N` |
| Auth | `POST /api/auth/{signup,login,logout,password}`, `GET/PATCH/DELETE /api/auth/me` |

Statuscodes (Typ → Status → Body `{ error: { code, entity?, id?, currentVersion?, reason?, fields? } }`): `NOT_FOUND` 404, `CONFLICT` 409, `VALIDATION` 422 (mit `fields`), `QUOTA` 413, unauthentifiziert 401 (eigener Code `UNAUTHENTICATED`, kein Repository-Fehler), Datenbank weg 503 → `STORAGE_UNAVAILABLE`. `wire.js` enthält beide Richtungen. `HttpRepository` rekonstruiert typisierte Fehler, sodass die Contract-Suite per `err.code` prüft. Netzwerkfehler (`fetch` wirft) → `StorageUnavailableError('unavailable')`.

## HttpRepository

Gleiche Oberfläche wie `Repository`: `tasks/columns/labels/contacts/attachments` (`list/get/create/update/delete/restoreDeleted/restore`), `moveTask`, `moveColumn`, `setDoneColumn`, `seedColumns`, `exportSnapshot`, `replaceAll`, `clearAll`, `meta`, `instanceId`, `closed`, `close()`, `markClosed()`, `EventTarget` mit `change` / `closed` / `reset`. Kein Vererben von `Repository` (private Felder, Engine-gebunden). Ein gemeinsames JSDoc-Typedef `RepositoryApi` fixiert die Oberfläche, `tsc` prüft beide.

Besonderheiten:
- **Anhänge:** `list({taskId})` holt Metadaten und lädt die Bytes parallel zu `Blob`s (die UI in `src/task/attachments.js:56` erwartet `r.blob`). Der Content-Endpunkt ist unveränderlich (`Cache-Control: private, max-age=31536000, immutable`), damit sind Wiederholungen billig. Lazy-Blobs sind eine spätere Optimierung.
- **Undo:** `delete()` gibt ein Snapshot-DTO zurück (`entity`, `record`, Anhangs-Metadaten ohne Bytes, `tasks`, `moveTasksTo`, `undoId`); `restoreDeleted(snapshot)` schickt nur `undoId`. Offene Prüfung in der Phasenplanung: Wo liest die UI Felder des Snapshots? (Gefunden wurde nur `src/app/contacts/actions.js:34`, der es durchreicht; `delete-queue` verzögert das Löschen und braucht kein Snapshot.)
- **Ereignisse:** Aus dem Envelope, `remote: false`. Der Poller liefert `remote: true`.
- **Instanz:** `instanceId` (UUID) geht als Header `X-Join-Instance` mit (Echo-Unterdrückung).
- `closed`/`markClosed`: bei 401 `markClosed('unauthenticated')`; `bootPage` leitet dann zum Login.

## Undo/`restoreDeleted` auf dem Server (Empfehlung: Hard Delete + `undo_log`)

Nicht Soft-Delete per `deleted_at`, nicht Client-Snapshot zurückschicken.

- **Hard Delete bleibt Hard Delete**: Alle Abfragen, Indizes, Unique-Constraints und das Contract-Verhalten ("Datensatz weg") bleiben unverändert. Soft-Delete würde jede Query, jeden Unique-Index und die ID-Kollisionssemantik (`exists`) verkomplizieren.
- Die Route `DELETE` ruft `repo.X.delete(...)`, bekommt den vollständigen `DeleteSnapshot` (inklusive Blobs) und schreibt ihn **im selben Tx** nach `undo_log` (`id uuid`, `entity`, `record_id`, `snapshot jsonb`, `created_at`) und `undo_blobs` (`undo_id`, `attachment_id`, `data bytea`). Die Antwort trägt `undoId`.
- `POST /api/X/:id/restore {undoId}` lädt den Snapshot, baut die Blobs wieder auf und ruft `repo.X.restoreDeleted(snapshot)`. Alle Schutzregeln des Repositories greifen (Zuweisungen nur wiederherstellen, wenn der Task noch existiert; verschobene Tasks bleiben; Erledigt-Invariante). Das Token wird **nicht** verbraucht: Ein zweiter Restore liefert natürlich `CONFLICT/exists`, wie in der Contract-Suite (Z. 545). Ist `entity` falsch, kommt `VALIDATION` (Z. 546).
- TTL 24 h; Bereinigung beim Start plus stündlich per `setInterval` (Prozessintern, kein Cron). Nur der löschende Nutzer darf mit seinem `undoId` wiederherstellen (Spalte `user_id`).
- **Gegenargument geprüft:** Ein Client-Snapshot würde bis zu 10 x 5 MB Anhänge erneut hochladen und fremden Datenstand vertrauen. Abgelehnt.

## Anhänge: `bytea` in PostgreSQL (Empfehlung)

Limit 5 MB pro Datei, 10 pro Task, Bilder sind clientseitig EXIF-bereinigt (`image-pipeline.js`). `bytea` in separater Tabelle (TOAST speichert große Werte außerhalb der Zeile):
- Transaktional mit Task-Löschen, Undo und Backup (ein `pg_dump` sichert alles, keine Waisen-Dateien, kein Dateisystem-Rollback bei Fehlschlag).
- Der Undo-Pfad braucht die Bytes ohnehin in der DB.
- Dateisystem/S3 lohnt erst bei großem Volumen. Die Engine kapselt das (`attachment_blobs` ist die einzige Stelle). Revisit ab ca. mehreren GB.

Pflichten auf dem Server (Client-Pipeline ist umgehbar): Typ-Allowlist (`ATTACHMENT_TYPES`), Größenlimit schon im Body-Parser (`hono/body-limit` auf 5 MB + Puffer, Abbruch vor dem Einlesen), Magic-Byte-Prüfung (`magicMatches`), Auslieferung mit `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, korrektem `Content-Type` aus der DB. Kein SVG (bereits ausgeschlossen).

## Auslieferung: Same-Origin (Empfehlung)

Eine Origin für Seiten und API. Folgen: Keine CORS-Konfiguration, die CSP (`tools/csp.mjs`) bleibt **unverändert** (`connect-src` fällt auf `default-src 'self'` zurück), Cookies brauchen kein `SameSite=None`.

- **Dev und Playwright:** `server/main.mjs` erzeugt einen `http.Server`; Pfade `/api/*` gehen an Hono (über `getRequestListener(app.fetch)` aus `@hono/node-server`), alles andere an den bestehenden statischen Handler. Dazu `scripts/serve.mjs` so umbauen, dass `createStaticHandler()` exportiert wird (Allowlist, saubere URLs, Sprachaushandlung, Header bleiben, `test/unit/serve.test.mjs` bleibt gültig). `npm run serve` bleibt statisch ohne Abhängigkeiten (Gast-Demo ohne Datenbank), `npm run dev:server` startet die kombinierte Variante. Die `webServer`-Konfiguration von Playwright bekommt ein zweites Projekt für Server-E2E.
- **Produktion:** nginx/Caddy liefert `dist/` und proxyt `/api/` an Node (`127.0.0.1:PORT`). Beispielregel in `docs/hosting-headers.md` ergänzen; `server`, `migrations`, `docker-compose.yml` in die Sperrliste. Für `/api/` `Cache-Control: no-store` (Ausnahme: Anhangs-Content) und `proxy_set_header X-Forwarded-For`.
- **Abgelehnt:** Hono liefert in Produktion auch die Statik (zwei Implementierungen der Allowlist, Cache- und Header-Logik; nginx kann es besser).

## Sitzung und CSRF

- **Token:** 32 Zufallsbytes (`crypto.randomBytes`), base64url im Cookie; in der DB nur `sha256(token)`. Cookie `__Host-join_session` in Produktion (`Secure`, `Path=/`, kein `Domain`), `HttpOnly`, `SameSite=Lax`. In Dev über `http://localhost`: Name ohne Präfix und ohne `Secure` per Config (`__Host-` verlangt `Secure`). Hono: `setCookie/getCookie/deleteCookie` aus `hono/cookie` (Optionen `httpOnly`, `sameSite`, `secure`, `maxAge`, `path`, `prefix` bestätigt).
- **Lebensdauer:** Standard 12 h gleitend; "angemeldet bleiben" (`remember` existiert im `AuthGateway`-Interface) 30 Tage. Session-Rotation beim Login. Logout und Passwortwechsel löschen die Sessions (Passwortwechsel: alle anderen Sessions beenden).
- **Passwort:** `crypto.argon2` (in Node 26.1 lokal vorhanden; in Node 24 ab 24.7 laut Release-Notes, MEDIUM, beim Setup prüfen) mit Fallback `scrypt` (N=2^17, r=8, p=1, `maxmem` anheben). Gespeichert als selbstbeschreibender String (Algorithmus, Parameter, Salt, Hash) für spätere Parameter-Upgrades. Gleichzeitig `login` mit Dummy-Hash bei unbekannter E-Mail (Timing, wie `local-gateway.js` heute). `isValidPassword`/Längenregeln aus `src/app/auth/password.js` wiederverwenden (DOM-frei).
- **CSRF:** `SameSite=Lax` plus eigene Middleware für **alle** unsicheren Methoden: `Sec-Fetch-Site` muss `same-origin` sein, sonst (alte Clients ohne den Header) muss `Origin` dem Host entsprechen; fehlt beides → 403. Zusätzlich verlangt jede JSON-Route `Content-Type: application/json` (Preflight-pflichtig bei Fremd-Origin). **Warum nicht `hono/csrf` allein:** Laut Doku prüft es nur CSRF-anfällige Content-Types (Formular-Typen). Der Rohdaten-Upload der Anhänge (`image/*`) und `text/plain`-Tricks wären sonst nicht abgedeckt. Ein Synchronizer-Token ist bei dieser Kombination nicht nötig.
- **Rate-Limit:** In-Memory pro IP und E-Mail für `login`/`signup` (eine Instanz, kein Redis). Hinter Proxy `X-Forwarded-For` nur vertrauen, wenn per Config aktiviert.
- **Registrierung:** Config `REGISTRATION=open|code|closed` (siehe Pitfalls).

## Änderungserkennung für Polling (Empfehlung: `change_log` + Cursor)

- Trigger `AFTER INSERT OR UPDATE OR DELETE` auf allen fünf Entitätstabellen schreiben `(entity, id, op, by)` nach `change_log`; `by` aus `current_setting('join.by', true)`, das `PgEngine.tx` per `set_config('join.by', instanceId, true)` setzt. Vorteil: atomar mit der Datenänderung, deckt Kaskaden und spätere Schreiber (Import, MCP) ohne Mehraufwand ab.
- **Cursor-Korrektheit:** Eine `bigserial` kann außerhalb der Commit-Reihenfolge sichtbar werden (Poller überspringt dann Zeilen). Weil jeder Schreib-Tx den Advisory-Lock hält, ist Commit-Reihenfolge gleich `seq`-Reihenfolge. Das ist eine bewusste, dokumentierte Invariante.
- `GET /api/changes?since=N` → `{ cursor, changes: [{entity, id, op: 'upsert'|'delete'}], reset?: true }`. Pro `(entity,id)` dedupliziert (letzter Stand). `since` fehlt/zu alt (jenseits der Aufbewahrung, z. B. 7 Tage oder 10 000 Zeilen) → `reset: true`, Client lädt alles neu. Initialer Cursor kommt aus dem ersten Laden (`GET /api/snapshot` liefert `cursor` mit, im selben REPEATABLE-READ-Tx, damit zwischen Laden und Polling nichts verloren geht).
- **Echo-Unterdrückung:** Eigene Schreibvorgänge (`by = instanceId`) werden herausgefiltert (Query-Parameter `instance=`), damit der Poller die eigenen Änderungen nicht doppelt als `remote` meldet. Andere Tabs desselben Nutzers haben eine andere Instanz-ID und bekommen sie korrekt.
- **Takt:** 5 s bei sichtbarem Tab (`document.visibilityState`), pausiert bei hidden, sofortiger Abruf bei `visibilitychange`/`online`/Fokus, exponentieller Backoff bei Fehlern (max 60 s). Ein günstiger Leerlauf-Request: leeres `changes`, kurzer Cache-freier Index-Scan `WHERE seq > $1`. ETag/304 bringt hier wenig (die Antwort ist ohnehin winzig). Kein WebSocket (Out of Scope).
- **Wirkung:** Der Poller ruft pro `(entity,id)` `dispatchEvent(new CustomEvent('change', { detail: { entity, op: 'update'|'delete', id, remote: true } }))`. Die Controller (`src/board/controller.js:249`, `contacts/controller.js:260`, `toolbar.js:159`, `dashboard.js:118`) reagieren bereits darauf und laden neu; `mover.shouldDefer` schützt laufende Drag-Vorgänge. Bei mehr als ca. 50 Änderungen oder `reset` einmal `reset`-artig neu laden statt 50 Ereignisse. Screenreader: höchstens eine zusammengefasste, höfliche Ansage ("Board aktualisiert"), nie pro Karte.

## Contract-Suite über HTTP

`test/contract/cases.mjs` ist importfrei und bekommt `{ create, assert }`. Zwei neue Runner, keine Änderung der Fälle außer Flags:

1. **Node, in-process (schnell, CI):** `test/server/contract-http.test.mjs`. `create()` setzt die Test-DB zurück (`TRUNCATE ... RESTART IDENTITY CASCADE`, serielle Ausführung innerhalb der Datei), baut `createApp({ sql, config })` und einen `HttpRepository` mit **injiziertem `fetch`**: `(url, init) => app.fetch(new Request(new URL(url, 'http://x'), init))`. Dazu ein Test-Helfer, der Nutzer plus Session direkt in die DB legt und das Cookie sowie `Sec-Fetch-Site: same-origin` im Wrapper setzt. Kein Netzwerk, kein Port.
2. **Direkt gegen `Repository` + `PgEngine` (Zwischenstufe):** gleiche Fälle ohne HTTP. Trennt Engine-Fehler von Transportfehlern. Phase "Engine" liefert so ein grünes Signal, bevor Routen existieren.
3. **Browser (ein Lauf als E2E):** Variante von `test/contract/browser-runner.mjs`, `create()` registriert ein Konto per `fetch` und liefert `createHttpRepository()`. Läuft gegen `server/main.mjs` in Playwright (Server-Projekt). Prüft echte Cookies, CSRF-Header, Blob-Übertragung im Browser.

Anpassungen an der Suite:
- Fähigkeits-Flags (`caps`) für Fälle, die handgebaute Snapshots an `restoreDeleted` geben oder `replaceAll`/`clearAll` mit Voll-Ersatz erwarten. Für HTTP werden solche Fälle übersprungen oder durch die `undoId`-Variante ersetzt. Zuerst `cases.mjs` auf betroffene Fälle durchsehen (Z. 527-590 und die `replaceAll`-Fälle).
- Auth-Fälle sind **nicht** Teil der Repository-Suite: eigene `test/server/auth.test.mjs` (Registrierung, Login, falsche Daten, Logout, Session-Ablauf, CSRF-Ablehnung, 401 ohne Cookie, Rate-Limit).
- Zusätzliche Mehrnutzer-Tests (neu, nicht Teil der Contract-Suite): zwei Sitzungen, gleichzeitiges `update` mit gleicher Version → genau eines gewinnt, das andere `CONFLICT` mit `currentVersion`; gleichzeitige `moveTask`; Poller sieht fremde Änderungen, nicht eigene.

## Datenfluss

**Schreiben (Verschieben):** UI optimistisch → `repo.moveTask(id, {columnId, afterId, version})` → `POST /api/tasks/:id/move` → Session/CSRF → `new Repository(new PgEngine(sql, instanceId)).moveTask(...)` → Lock, Versionsprüfung, `#place`, `put` → Trigger füllt `change_log` → Commit → Antwort `{ data: task, events: [...] }` → Client dispatcht Ereignisse. Bei 409: `ConflictError(currentVersion)` → bestehender Rollback in `move.js`, danach Neuladen und Ansage.

**Lesen fremder Änderungen:** Poller → `GET /api/changes?since` → Ereignisse `remote: true` → Controller laden betroffene Daten neu → View Transition.

**Start:** `bootPage` → `gateway.currentAccount()` (Composite: `/api/auth/me`, sonst lokaler Gast-Marker) → `openRepositoryFor(account)` → bei Konto `seedColumns` idempotent (erster Nutzer legt Standardspalten an, `meta.seeded` verhindert Doppel) → `GET /api/snapshot`-Cursor → Poller starten.

## Muster

### Muster 1: Server-Repository pro Request
`new Repository(new PgEngine(sql, { by }), { now, uuid })` ist billig (kein Kanal, keine Verbindung). Kein Singleton, damit `by` je Request stimmt. `channel` (BroadcastChannel) bleibt `null`.

### Muster 2: Routen sind dünn
Eine generische Funktion `entityRoutes(entity)` registriert List/Get/Create/Patch/Delete/Restore; Sonderrouten (`move`, `done-column`, `seed`, Anhänge) einzeln. Validierung ausschließlich im Repository (`normalizeCreate`/`normalizePatch`), Body ungeprüft hineingeben, nie eigene Feldlogik in den Routen.

### Muster 3: Zentrales Fehler-Mapping
`app.onError` → `errorToWire(err)` → Status; unbekannte Fehler → 500 ohne Details (keine Stacktraces, keine Feldwerte, analog zur Regel in `export.js`).

## Anti-Muster

- **Fachlogik auf dem Server in SQL neu schreiben.** Zwei Implementierungen driften; Contract-Parität geht verloren. Nur wenn Messungen es erzwingen (z. B. `getAll` bei sehr großen Boards).
- **`replaceAll`/`clearAll` im Servermodus wie lokal.** Löscht das Board für alle Nutzer.
- **Ereignisse aus Polling UND Antwort doppelt rendern** (Echo). Instanz-ID filtert.
- **Sessions in JWT.** Widerruf und Logout werden schwer; DB-Sessions sind einfacher und sicherer hier.
- **Zeitstempel/`version` vom Client übernehmen.** Der Server vergibt beides (`#now`, `version + 1`). `create` akzeptiert nur die ID.

## Skalierung

| Aspekt | Team (5-20) | 200 Nutzer | 10 000 |
|---|---|---|---|
| Schreib-Lock | unkritisch | unkritisch | pro Board sharden (außerhalb v2) |
| Polling | 5 s, Index-Scan | ca. 40 Req/s, ok | ETag/SSE erwägen |
| `getAll` für Tasks | trivial | ok (<20 000) | gezielte Queries |
| Anhänge in DB | ok | ok | Objektspeicher |

## Build-Reihenfolge (Abhängigkeiten)

1. **Fundament:** `server/` Gerüst, `docker-compose.yml` (dev + test-DB), Migrationsrunner, `0001_init.sql`, `config.mjs`, `wire.js`, `check-deps`-Anpassung, npm-Skripte. Hono-App mit `/api/health`. *Liefert:* Grundlage für alles. Vermeidet: Collation- und Constraint-Fehler später (siehe Pitfalls).
2. **PgEngine + Server-Repository:** Contract-Suite direkt gegen `Repository + PgEngine` (Variante 2). Das ist das größte Risiko (Transaktionssemantik, Lock, Mapping, Undo-Log, Blobs) und braucht weder HTTP noch Auth. Ohne diese Stufe lässt sich Transport nicht von Logik trennen.
3. **REST-Routen + `HttpRepository` + Envelope:** Entitäten, Move, Anhänge, `undo_log`, Snapshot. Contract-Suite über HTTP in-process (Variante 1). Dev-Bypass-Nutzer nur in Tests. *Abhängig von 2.*
4. **Auth + Sessions + CSRF + Guards:** `users`/`sessions`, Argon2/scrypt, Rate-Limit, `HttpAuthGateway`, Composite-Gateway, `openRepositoryFor` in den 5 Seiten, `guard.js`/`session.js`, Login/Signup-UI gegen Server, Passwort ändern, Konto löschen. Auth-Tests, 401-Abdeckung für jede Route (Test, der alle Routen ohne Cookie aufruft). *Abhängig von 3.*
5. **Sync und Konflikte:** `change_log` + Trigger, `/api/changes`, Poller, Echo-Filter, `moveTask` mit Version in UI, Konflikt-UX im Task-Dialog ("wurde inzwischen geändert": Neu laden / Meine Änderung erneut anwenden), Ansagen (a11y), Zwei-Kontext-E2E. *Abhängig von 4 (Nutzer) und 3.*
6. **Datenübernahme und Settings:** Gast-Export → Server-Import (Merge, Idempotenz über UUID, siehe Pitfalls), Exportformat bleibt `join-export` v1, Daten-Seite im Servermodus, DE/EN-Schlüssel, Rechtstexte um Server-Verarbeitung ergänzen (Datenschutzerklärung: Konto-Daten, Session-Cookie, Hosting). *Abhängig von 4, 5.*
7. **Härtung und Betrieb:** Undo-/Change-Bereinigung, Backup-Hinweis (`pg_dump`), `docs/hosting-headers.md` und Proxy-Beispiele, Lasttest Polling, Server-E2E in CI, Safari/Firefox-Lauf (`ALL_BROWSERS=1`). API-04 (Hosting/Deployment) bleibt außerhalb.

Parallelisierbar: Auth-UI-Gerüst (Phase 4) und Poller-Gerüst (Phase 5) können gegen Mocks starten; Migrationen 0002/0003 sind unabhängig von der Engine.

## Forschungsflags für die Phasenplanung

- **Phase 2:** Transaktions-/Lock-Verhalten mit `postgres.js` (`sql.begin`, `set_config`, `pg_advisory_xact_lock`), Verhalten bei Trigger plus `ON CONFLICT`. Kurzer Spike. `CREATE UNIQUE INDEX ... WHERE is_done` mit `#clearOtherDone`-Reihenfolge testen.
- **Phase 3:** Welche Contract-Fälle hängen an handgebauten Snapshots (siehe `caps`)? Wo liest die UI Snapshot-Felder?
- **Phase 4:** `crypto.argon2` in der Ziel-LTS (Node 24.x) verifizieren; `guard.js`-Verhalten (Flash bei Reload) mit Server-Marker; Cookie-Verhalten `__Host-` auf localhost in Safari (Safari akzeptiert `Secure`-Cookies über `http://localhost` nicht überall; Dev-Config ohne Präfix).
- **Phase 5:** Konflikt-UX und Screenreader-Ansagen (neu, nicht standardisiert). Gegebenenfalls kurze UX-Recherche.
- **Phase 6:** Merge-Import (ID-Kollision, Spalten-Zuordnung, `selfContactId`) und Datenschutztexte (juristisch prüfen lassen).

## Quellen

- Code: `src/data/repository.js`, `schema.js`, `errors.js`, `index.js`, `export.js`; `src/app/auth/{gateway,local-gateway,session}.js`; `src/app/boot-page.js`; `scripts/serve.mjs`; `tools/{csp,check-deps}.mjs`; `docs/hosting-headers.md`; `test/contract/{cases,browser-runner}.mjs`; `test/unit/repository-memory.test.mjs` (HIGH)
- Hono per Context7 `/honojs/hono` (csrf-Optionen und Content-Type-Einschränkung, `CookieOptions`, `app.request`) (HIGH)
- `crypto.argon2` in Node 26.1 lokal geprüft (HIGH); in Node 24 LTS nicht geprüft (MEDIUM)
- Alle Schema-, Lock- und Polling-Entscheidungen: Architekturableitung, nicht extern belegt (MEDIUM)
