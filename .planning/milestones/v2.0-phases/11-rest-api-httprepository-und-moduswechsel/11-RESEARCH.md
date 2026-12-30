# Phase 11: REST-API, HttpRepository und Moduswechsel - Research

**Researched:** 2026-12-29
**Domain:** Hono-REST über bestehendem Repository, HTTP-Client mit gleicher Oberfläche, Moduswechsel, Sitzungsablauf
**Confidence:** HIGH (Codebase gelesen, Transportverhalten per Experiment geprüft)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### REST-Vertrag und Transport
- Routenschnitt exakt nach der Tabelle „REST-Ressourcen“ in ARCHITECTURE.md: generische `entityRoutes(entity)` für `list/get/create/update/delete/restore` (`GET/POST /api/{tasks,columns,labels,contacts}`, `GET/PATCH/DELETE /api/X/:id`, `POST /api/X/:id/restore`, `POST /api/X/restore-record`), Sonderrouten `POST /api/tasks/:id/move`, `POST /api/columns/:id/move`, `PUT /api/columns/done-column`, `POST /api/columns/seed`, `GET /api/snapshot`, `GET/PUT /api/meta/:key` (Allowlist). Routen sind dünn: Body ungeprüft an das Repository, Validierung nur in `normalizeCreate`/`normalizePatch`.
- Pro Request `new Repository(new PgEngine(sql, { by: instanceId }), { now, uuid })` (Muster aus Phase 9); `instanceId` kommt aus dem Header `X-Join-Instance` (UUID-Format geprüft, sonst serverseitig erzeugt).
- Lesen liefert nackte Ressourcen, Schreiben den Envelope `{ data, events: [{ entity, op, id }] }`; der Client dispatcht die Ereignisse als `remote: false` (Contract-Suite prüft exakte Ereignisse inkl. Kaskaden).
- Fehler über neues, DOM-freies `src/data/wire.js` (`errorToWire`/`wireToError`), von Server und Client importiert: `NOT_FOUND` 404, `CONFLICT` 409 (mit `currentVersion`/`reason`), `VALIDATION` 422 (mit `fields`), `QUOTA` 413, `UNAUTHENTICATED` 401, Datenbank weg 503 `STORAGE_UNAVAILABLE`, unbekannt 500 ohne Details. Netzwerkfehler (`fetch` wirft, Timeout) → `StorageUnavailableError('unavailable')`, kein Rückfall.
- Client-IDs bei `create` erlaubt (UUID-Format geprüft), zweite Anlage mit gleicher ID → 409 `exists`. Zeitstempel und `version` vergibt ausschließlich der Server.
- Alle `/api`-Antworten `Cache-Control: no-store` (Ausnahme Anhangs-Content). JSON-Body-Limit für Entitäten-Routen 256 KB (Planner darf nach Messung anpassen), ungültiges JSON → 400 ohne Stacktrace.
- `GET /api/snapshot` liefert bereits jetzt einen `cursor` (aktuelles `max(seq)` aus `change_log`, im selben REPEATABLE-READ-Tx), damit Phase 12 ohne Vertragsbruch anknüpft. `/api/changes` selbst kommt erst in Phase 12.

#### Verschieben, Konflikt und Undo
- `moveTask` wird im Frontend immer mit `version` aufgerufen (`src/board/move.js:172` ergänzen, `archive-logic.js` bleibt mit `version`). Der Server berechnet die Position aus `beforeId`/`afterId` unter dem globalen Schreib-Lock (Repository-Logik unverändert), nie aus einem Client-Schlüssel. Move ist ein einziger atomarer Request.
- Move prüft die Task-Version (wie Feld-Updates). Bei 409: bestehender Rollback in `move.js`, Board neu laden, Fokus bleibt auf derselben Karte, Ansage über die bestehende Live-Region („Verschieben nicht möglich, die Aufgabe wurde inzwischen geändert“). Die ausgebaute Konflikt-UX (Dialog-Varianten, Banner) folgt in Phase 12.
- Undo: Hard Delete + neue Migration `0006_undo.sql` mit `undo_log` (`id uuid`, `user_id`, `entity`, `record_id`, `snapshot jsonb`, `created_at`) und `undo_blobs` (`undo_id`, `attachment_id`, `data bytea`), im selben Tx wie das Löschen geschrieben. `DELETE` antwortet mit Snapshot-DTO (ohne Bytes) plus `undoId`; `restoreDeleted(snapshot)` schickt nur `undoId`. Token wird nicht verbraucht (zweiter Restore → `CONFLICT/exists` wie in der Contract-Suite). TTL 24 h, Bereinigung beim Start und stündlich prozessintern. Nur der löschende Nutzer darf wiederherstellen (fremd → 404).
- Klare Meldungen statt stiller Fehler: Löschen eines bereits von anderen gelöschten Elements (404) → Toast „wurde bereits von jemand anderem gelöscht“ und Board neu laden; Undo nach abgelaufenem/unbekanntem Token (404) bzw. bei Konflikt (409) → eigene, verständliche Meldung per Live-Region. Texte DE/EN.

#### Anhänge auf dem Server
- `POST /api/attachments?taskId=&name=&id=` mit rohem Body (`Content-Type: image/jpeg|png|webp`), kein multipart. Größenlimit über `hono/body-limit` vor dem Einlesen (`config.uploadMaxBytes` aus `UPLOAD_MAX_BYTES`, Default 5 MB, plus kleiner Puffer), Überschreitung → 413 `QUOTA`. Anzahl pro Task (`UPLOAD_MAX_PER_TASK`, Default 10) prüft das Repository bzw. die Route.
- Typprüfung serverseitig über Magic Bytes (`magicMatches` aus `src/data/export.js` exportieren und wiederverwenden) gegen die Typ-Allowlist `ATTACHMENT_TYPES`; Abweichung zwischen deklariertem Typ und Magic Bytes → 422 `VALIDATION`. Kein SVG. Der Server rechnet keine Bilder um (EXIF-Bereinigung bleibt Client-Pipeline, im Datenschutztext Phase 13 erwähnen).
- `GET /api/attachments?taskId=` liefert nur Metadaten über einen bytes-freien Weg (Phase-9-Info umgesetzt); `GET /api/attachments/:id/content` liefert die Bytes nur mit gültiger Sitzung, mit `Content-Type` aus der DB, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, `Cache-Control: private, max-age=31536000, immutable`.
- `HttpRepository.attachments.list` lädt die Bytes parallel zu `Blob`s (UI-Parität mit `src/task/attachments.js`); Lazy-Blobs sind spätere Optimierung. Löschen des Tasks entfernt Anhänge vollständig (FK-Kaskade auf `attachments`/`attachment_blobs`; nur die Undo-Kopie in `undo_blobs` bleibt bis zum TTL-Ablauf) – per Test belegt.

#### Moduswechsel und Sitzungsablauf
- Neues `src/data/open-for-account.js`: `openRepositoryFor(account)` → Gast: `openRepository('guest'…)` wie bisher (IndexedDB), Konto mit `mode: 'server'`: `createHttpRepository()`. Ersetzt `openRepository(account.id)` in `board.js`, `contacts.js`, `dashboard.js`, `settings.js`, `palette.js` (mechanisch). Der Modus wird einmal pro Seitenstart bestimmt (Marker `mode: 'server'` + `/api/auth/me`), nie zur Laufzeit gewechselt; kein `catch`, das auf IndexedDB ausweicht. Ist der Server nicht erreichbar, greift die bestehende `serverUnreachable`-Logik (Hinweis statt lokalem Rückfall).
- Nachweise (E2E): Gast-Modus mit Netzwerk-Routing, das jeden `/api`-Request als Fehler wertet; Server-Modus prüft, dass keine `join-*`-IndexedDB geöffnet/angelegt wird (`indexedDB.databases()` vor/nach); Wechsel Gast → Konto → Gast verändert keine Daten auf beiden Seiten.
- Bestehende lokale IndexedDB-Daten, die Server-Konten über die Phase-10-Brücke angelegt haben, werden weder gelesen noch migriert noch gelöscht (Entwicklungsstand, keine echten Nutzer). Übernahme bei Bedarf später über Export/Import (Phase 13).
- Standardspalten: Beim ersten Server-Boot ruft die Seite `seedColumns` idempotent (über `meta.seeded`), damit das gemeinsame Board nie spaltenlos ist. Kein Demo-Seed im Server-Modus (Demo bleibt Gast-Feature).
- Datenbereich in `/settings` im Server-Modus: „Ersetzen“-Import und „Alle Daten löschen“ ausgeblendet; `HttpRepository.replaceAll`/`clearAll` werfen `VALIDATION` mit `reason: 'unsupported'`, es gibt keine Server-Routen dafür. Export/Import für das Server-Board folgt in Phase 13 (ACC-02, -03, -05).
- AUTH-14: Jede 401-Antwort → `HttpRepository.markClosed('unauthenticated')` → `bootPage` sichert einen offenen Dialog-Entwurf (nur Formularfelder des Task-/Kontakt-Dialogs, keine Anhangs-Bytes) in `sessionStorage` (pro Pfad, tab-gebunden), löscht den Server-Marker und leitet per `location.replace` auf `/login?next=<Pfad+Query>&reason=expired`. Login zeigt einen höflichen Hinweis (`role="status"`, DE/EN „Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.“) und leitet nach Erfolg über `safeNext` zurück (nur same-origin-Pfade). Die Seite öffnet den Dialog wieder (Deep-Link `?task=` existiert), setzt den Entwurf ein, sagt „Entwurf wiederhergestellt“ an und löscht den `sessionStorage`-Eintrag. Bei Abbruch/anderem Konto wird der Entwurf verworfen.

#### Tests
- Contract-Suite über HTTP in-process: neuer Runner (z. B. `server/test/contract-http.db.test.mjs`) importiert `test/contract/cases.mjs`, `create()` setzt die Test-DB zurück, baut `createApp` und einen `HttpRepository` mit injiziertem `fetch` (Cookie + `Sec-Fetch-Site: same-origin` per Test-Helfer, Nutzer/Session direkt in der DB). Fälle nur über Fähigkeits-Flags (`caps`) anpassen: handgebaute Snapshots an `restoreDeleted` (cases.mjs ab Z. 527) laufen über die `undoId`-Variante bzw. werden für HTTP übersprungen; `replaceAll`/`clearAll`-Fälle für HTTP übersprungen. Die Fälle selbst bleiben unverändert; Research inventarisiert die betroffenen Fälle.
- Ein Browser-Lauf der Contract-Suite als Server-E2E (Port 4174, Playwright-Server-Projekt aus Phase 10) mit echtem Cookie, CSRF-Headern und Blob-Übertragung.
- Zwei-Nutzer-E2E (zwei Browser-Kontexte): beide sehen dasselbe Board, Anlegen/Bearbeiten/Löschen sichtbar nach Neuladen; paralleles Update mit gleicher Version → genau ein Sieger.
- Default-deny-Test aus Phase 10 deckt alle neuen Routen automatisch ab (ohne Cookie 401).

### Claude's Discretion
- Dateiaufteilung unter `server/routes/` (z. B. `entities.mjs`, `attachments.mjs`, `undo.mjs`), Name/Nummer der Undo-Migration (nächste freie: 0006), interne Struktur von `http-client.js`, genaue Timeout-Werte des Clients, Plan-Wellen-Schnitt (Empfehlung Research: (a) Entitäten, Move, HttpRepository, Moduswechsel; (b) Anhänge, Undo, AUTH-14), Form des `RepositoryApi`-Typedefs für `tsc`.

### Deferred Ideas (OUT OF SCOPE)

- `/api/changes`, Poller, Echo-Filter, Änderungshinweis, Konflikt-Dialog „Neu laden / Meine Änderung erneut anwenden“, Offline-/Fehlerbanner → Phase 12.
- Export/Import des Server-Boards, eigener Kontakt bei Registrierung, Konto löschen, finale UI für „Alle Daten löschen“/„Ersetzen“ im Server-Modus, Bereinigung alter Brücken-IndexedDBs → Phase 13.
- Lazy-Laden von Anhangs-Blobs (nur Metadaten + URL in der Liste) → spätere Optimierung.
- Undo-/Sitzungs-Aufräum-Härtung, Cross-Browser-Lauf → Phase 14.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Beschreibung (REQUIREMENTS.md, gekürzt) | Research-Grundlage |
|----|------------------------------------------|--------------------|
| SYNC-01 | Gemeinsames Board über `HttpRepository`, Contract-Suite auch über HTTP grün | Muster 1, 2, 3; Contract-Inventur |
| SYNC-03 | Verschieben mit Versionsprüfung, atomar, Rollback + Ansage | Muster 6; Pitfall 9 |
| SYNC-07 | Löschen mit Undo auf dem Server, klare Meldung bei Fremdlöschung | Muster 4; Pitfalls 10, 11 |
| SYNC-08 | Anhänge: Magic Bytes, Größe, nur angemeldet, vollständig entfernt | Muster 5; Pitfalls 1, 3, 4 |
| SYNC-09 | Genau eine Datenquelle pro Sitzung | Muster 7; Pitfalls 6, 7 |
| AUTH-14 | Sitzungsablauf: Hinweis, Rückkehr, Entwurf bleibt | Muster 8; Pitfall 8 |
</phase_requirements>

## Summary

Der Server braucht keine neue Fachlogik: Pro Request läuft `new Repository(new PgEngine(sql, { by }))`, die Routen sammeln die `change`-Ereignisse und liefern `{ data, events }`. Die einzige nötige Erweiterung der Engine ist ein Hook **innerhalb** der Transaktion (für `undo_log`, Anhangs-Anzahl und Snapshot-`cursor`). `Repository` bleibt unverändert. Neue Pakete sind nicht nötig.

Die größten Risiken liegen nicht im REST-Schnitt, sondern an Stellen, die CONTEXT und ARCHITECTURE nicht nennen: (1) `createApp` überschreibt heute jede Antwort mit globaler CSP und `cache-control: no-store`; (2) die Contract-Suite benutzt Fantasie-Bildbytes und den Meta-Schlüssel `x`, beides würde an Magic-Byte-Prüfung und Meta-Allowlist scheitern; (3) jede Seite öffnet beim Boot die IndexedDB `join-accounts`, und der Server-Login legt `join-<uuid>` an, was SYNC-09 verletzt; (4) mehrere UI-Stellen verschlucken Fehler oder zeigen Browser-Speicher-Texte.

**Die Research-Flag-Inventur fällt anders aus als erwartet:** `test/contract/cases.mjs` enthält **keinen** `replaceAll`/`clearAll`-Fall und **keinen** handgebauten Snapshot an `restoreDeleted`. Handgebaute Datensätze gehen nur an `restore(record)` (Route `restore-record`). Es sind also keine `caps`-Flags und keine übersprungenen Fälle nötig, sondern zwei injizierbare Abhängigkeiten in `createApp` (Bildprüfer, Meta-Allowlist).

**Primary recommendation:** Zuerst `wire.js`, Engine-Hook, Migration 0006 und Routen bauen, dann `HttpRepository` gegen die unveränderte Contract-Suite grün bekommen, erst danach Moduswechsel, UI-Fehlerpfade und AUTH-14.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Validierung, Version, Position, Kaskaden | API (`Repository` auf dem Server) | Browser (nur Vorprüfung von IDs und Anhängen) | Server ist die Wahrheit |
| Schreib-Serialisierung | Datenbank (Advisory-Lock) | — | vorhanden in `PgEngine` |
| Undo-Kopie | Datenbank | API | gleiche Tx wie Delete |
| Bildprüfung (Typ, Größe, Anzahl) | API | Browser (Pipeline, EXIF) | Client ist nicht vertrauenswürdig |
| Zugriffsschutz | API (Default-deny, CSRF) | — | Phase 10 |
| Moduswahl | Browser | — | einmal pro Seitenstart aus dem Konto |
| Entwurfserhalt | Browser (`sessionStorage`) | — | tab-gebunden |
| Konfliktmeldung, Rollback | Browser | — | UI-SPEC |

## Project Constraints (from CLAUDE.md)

- Vanilla HTML/CSS/ES-Module, **keine Laufzeit-Abhängigkeiten im Frontend**, Build nur wenn unvermeidbar. Server nur `hono`, `@hono/node-server`, `postgres` (SRV-03, `check-deps`).
- WCAG 2.2 AA / BITV: Live-Region-Ansagen, Fokus sichtbar und nie verloren, Tastaturbedienung, Zielgrößen, `prefers-reduced-motion`.
- DSGVO: keine Drittanbieter-Requests, Datensparsamkeit (keine Inhalte, keine IPs loggen).
- DE/EN mit identischen Schlüsselmengen.
- JSDoc + `// @ts-check`. `typescript` ist **nicht** in `devDependencies`; nicht ergänzen. Das `RepositoryApi`-Typedef ist Dokumentation, kein Gate.
- Änderungen nur innerhalb eines GSD-Workflows. Ausgaben an den Nutzer auf Deutsch. Nicht pushen.

## Standard Stack

Keine neuen Pakete. Installiert und geprüft [VERIFIED: server/node_modules]:

| Library | Version | Zweck in Phase 11 |
|---------|---------|-------------------|
| `hono` | 5.0.5 | Routen, `bodyLimit` |
| `@hono/node-server` | 2.2.0 | `getRequestListener` (in `main.mjs` bereits im Einsatz) |
| `postgres` | 4.3.0 | Engine, Undo-Tabellen |
| `@playwright/test` | 1.66.1 | Server-E2E |

**Alternatives Considered:** entfällt (alles gesperrt). **Installation:** nichts.

## Package Legitimacy Audit

Nicht anwendbar: Phase 11 installiert keine externen Pakete. Kein slopcheck-Lauf nötig.

## Architecture Patterns

### Datenfluss

```
Seite -> bootPage -> gateway.currentAccount()
                        |-- Gast/lokal  -> openRepository(id)      -> IndexedDB
                        '-- mode=server -> createHttpRepository()
UI -> repo.X() -> http-client (credentials, X-Join-Instance, Timeout)
   -> [CSRF] -> [bodyLimit] -> [Session] -> [Default-deny] -> Route
   -> Repository -> PgEngine.tx (Lock) -> Tabellen + change_log
                        '-- Hook in Tx: undo_log/undo_blobs, Anzahl, cursor
   <- { data, events } | { error: { code, ... } }
   -> Client dispatcht change (remote:false) -> UI rendert
   -> 401 -> Entwurf sichern -> Marker löschen -> /login?next=..&reason=expired
```

### Recommended Project Structure

```
src/data/wire.js               # errorToWire / wireToError, UnauthenticatedError (DOM-frei)
src/data/http-client.js        # fetch, Header, Timeout, Fehlerabbildung
src/data/http-repository.js    # gleiche Oberfläche wie Repository, EventTarget
src/data/open-for-account.js   # einzige Weiche; http-repository nur per import()
src/app/session-expiry.js      # Entwurfs-Provider, Redirect, Wiederherstellung
src/ui/notify.js               # ein Meldungskanal (Toast oder Dialog-Hinweis)
server/routes/entities.mjs     # generisch + Sonderrouten
server/routes/attachments.mjs
server/routes/undo.mjs         # Schreiben/Laden/Purge
server/migrations/0006_undo.sql
server/test/contract-http.db.test.mjs
```

`http-repository.js` per dynamischem `import()` laden: `test/unit/budget.test.mjs` zählt nur statische Importe, Gäste zahlen dann nichts. Die neuen UI-Helfer (notify, Entwurf) zählen mit; `board.html` (106 KB) und `contacts.html` ggf. begründet nachkalibrieren. [VERIFIED: codebase]

### Muster 1: Engine-Hook statt Repository-Änderung

`Repository.#write` ist privat, `delete()` liefert den Snapshot als Rückgabewert von `engine.tx`. `PgEngine` bekommt eine Option, die nach `fn` und vor dem Commit läuft, in beiden Modi:

```js
// pg-engine.mjs, innerhalb sql.begin
const result = await fn(makeStores(tx, storeNames, writable));
await this.#inTx?.(tx, result, mode);
return result;
```

Nutzung: Delete-Route schreibt `undo_log` (atomar), Upload-Route zählt Anhänge je Task und wirft bei Überschreitung (Rollback, unter Lock, ohne Race), Snapshot liest `coalesce(max(seq),0)` in derselben REPEATABLE-READ-Tx.

### Muster 2: Dünne Routen

```js
const repo = new Repository(new PgEngine(sql, { by: instanceId, inTx }), { now, uuid });
const events = [];
repo.addEventListener('change', (e) => { const { entity, op, id } = e.detail; events.push({ entity, op, id }); });
const data = await repo.tasks.update(c.req.param('id'), body);
return c.json({ data, events });
```

Regeln:
- `DELETE /api/X/:id?version=&moveTasksTo=` (Query laut ARCHITECTURE-Tabelle, nicht Body). `version` mit `Number()` wandeln. Der Client muss trotzdem `content-type: application/json` setzen, sonst antwortet die CSRF-Middleware mit 415. [VERIFIED: csrf.mjs]
- Body vor dem Weiterreichen auf "Objekt" prüfen: `moveTask(id, null)` wirft beim Destrukturieren einen `TypeError` (500). `seed`: `Array.isArray(specs)` und Länge begrenzen.
- `onError`: `mapPgError(err)` und bei `RepositoryError` `errorToWire`. Nur `code, entity, id, reason, currentVersion, fields` ausgeben, nie `message`/`cause`. `StorageUnavailableError`: `unavailable` -> 503, `internal` -> 500.
- `bodyLimit` 256 KB je Entitäten-Pfad (`/api/tasks/*` trifft auch `/api/tasks` [VERIFIED: Experiment]); Anhänge eigenes Limit, nicht global auf `/api/*`.
- Metadaten-Anhänge und Snapshot brauchen eigene SQL bzw. `fromRow` ohne Blob: `repo.attachments.list` joint immer die Bytes. `exportSnapshot()` ebenso, daher in der Snapshot-Route nicht verwenden.
- Meta: `GET` auf nicht erlaubten Schlüssel liefert `{}` (nicht 422, sonst scheitert `meta.get('selfContactId')` und der Contract-Schlüssel `unknown`), `PUT` darauf 422. Erlaubt: `labelsSeeded` (lesen/schreiben), `seeded` (lesen). `selfContactId` gehört **nie** ins geteilte Meta.

### Muster 3: HttpRepository

Oberfläche laut ARCHITECTURE, plus Flag `remote = true`. Kein Erben von `Repository`.

- **Client-Vorprüfung wie lokal** (Contract-Fall "ungültige IDs"): `isUuid` vor jedem Request (`NOT_FOUND`), `list`-Filter (`VALIDATION`), `moveColumn(bad)`.
- `attachments.create`: zuerst `normalizeCreate('attachments', input)` lokal (SVG -> `VALIDATION`, sonst käme 415 von CSRF; >5 MiB -> `VALIDATION` ohne Upload).
- `attachments.get/list`: Metadaten, dann `Promise.all` über `/content`; 404 bei einem Inhalt = Eintrag auslassen.
- `restoreDeleted(snap)`: `snap.entity !== entity` -> `VALIDATION`; sonst `POST /api/X/{snap.record.id}/restore { undoId }`. Der Server prüft `entity` erneut.
- `wireToError` muss **echte Klassen** erzeugen: `dialog.js` prüft `e.name === 'NotFoundError'`; der Code-Fallback dort bildet `NOTFOUND` (ohne Unterstrich) und greift nie. `contacts/controller.js` nutzt `instanceof ConflictError`. [VERIFIED: codebase]
- Netzfehler/Timeout/502-504 -> `StorageUnavailableError('unavailable')` mit `err.remote = true`; 500/403/415 -> `('internal')`, `remote = true`.
- Timeouts: 20 s (über `statement_timeout` 15 s), Uploads 60 s. Kein automatischer Retry bei Schreibzugriffen.
- `replaceAll`, `clearAll`, `exportSnapshot` (UI ausgeblendet): `ValidationError` mit zusätzlich gesetztem `.reason = 'unsupported'`. `attachments.restore` ist über JSON nicht darstellbar, gleiches Verhalten.
- `DELETE` immer mit `keepalive: true`; `fetch` **synchron** im Methodenaufruf starten (kein `await` davor), sonst geht der Commit bei `pagehide` verloren.

### Muster 4: Undo

`0006_undo.sql`: `undo_log(id uuid pk default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade, entity text, record_id uuid, snapshot jsonb, created_at timestamptz default now())`, `undo_blobs(undo_id references undo_log on delete cascade, attachment_id uuid, data bytea, primary key(undo_id, attachment_id))`.

- Snapshot ohne Blobs in `jsonb`; bei `entity = 'attachments'` liegt der Blob in `record.blob` und muss ebenfalls nach `undo_blobs`.
- Restore: `where id and user_id and created_at > now() - interval '24 hours'`, sonst 404. TTL also auch beim Lesen prüfen, nicht nur beim Purge. Blobs mit `new Blob([data], { type })` rekonstruieren.
- Purge neben `purgeExpired` in `main.mjs` (beim Start, stündlich).
- Test-Reset (`helpers/pg-repo.mjs` `resetDb`) um beide Tabellen ergänzen.
- `undo_log` enthält bis 24 h personenbezogene Daten: in Phase 13 im Datenschutztext nennen.

### Muster 5: Anhänge

```js
app.use('/api/attachments', bodyLimit({ maxSize: config.uploadMaxBytes + 1024, onError: (c) => apiError(c, 413, 'QUOTA') }));
// Route: bytes = await c.req.arrayBuffer(); > uploadMaxBytes -> 413
// verifyImage(bytes, type) (Default magicMatches aus export.js) sonst 422
// repo.attachments.create({ id, taskId, name, blob: new Blob([bytes], { type }) })
```

- CSRF-Ausnahme **in `createApp` selbst** setzen (`{ pathPrefix: '/api/attachments', types: ATTACHMENT_TYPES }`): `main.mjs` und `e2e-server.mjs` übergeben heute nichts.
- `ATTACHMENT_TYPES` enthält GIF; die Client-Pipeline lädt nur WebP/JPEG hoch. Allowlist = `ATTACHMENT_TYPES` (Parität, DB-Constraint), GIF bleibt erlaubt.
- `UPLOAD_MAX_BYTES` über 5 MiB wirkt nicht (Schema und DB-Constraint deckeln).
- Anzahlgrenze als `ValidationError([{ field: 'attachments', code: 'too_many' }])` -> UI `attach.error.limit`.
- `attachments.js` `commit()` liefert nur Dateinamen; für die Meldungen je Datei laut UI-SPEC `{ name, code }` zurückgeben.
- Content-Route: `Content-Type` aus der DB, `nosniff`, `default-src 'none'; sandbox`, `private, max-age=31536000, immutable`. `fetch` -> `Blob` -> `blob:`-URL funktioniert mit der Seiten-CSP (`img-src 'self' blob:`, `connect-src` fällt auf `'self'`). [VERIFIED: tools/csp.mjs]

### Muster 6: Move mit Version

- `createMover` bekommt `getVersion(id)` aus der `taskMap` des Controllers; `renderOne` hält sie aktuell.
- Tastatur und Drag sperren bereits während `mover.isBusy()`. Das Move-Menü (`move-menu.js`) sperrt nicht: je Task eine Promise-Kette um `repo.moveTask`, Version nach Abschluss der vorigen lesen, und das Zwischen-`rerender` auslassen, solange weitere Moves derselben Karte warten (sonst Flackern). [VERIFIED: codebase]
- Fehlerzweige nach UI-SPEC §2 (`version` -> `reload()` + `move.error.conflict`, 404 -> `focusCardOrFallback`). Für `reload` braucht der Konflikt `ctx.reload`, nicht nur `rerender`.

### Muster 7: Moduswechsel ohne IndexedDB

1. `ServerAuthGateway.toAccount` setzt `mode: 'server'`. `openRepositoryFor(account)` entscheidet **nur am Konto-Objekt**, nie erneut am Marker: nach einem 401 ist der Marker weg, `palette.js` (öffnet lazy) würde sonst `join-<uuid>` in IndexedDB anlegen.
2. `createLocalGateway()` ruft heute bei jedem Boot `openRegistry()` (`join-accounts`). Registry lazy öffnen.
3. `#establish` seedet `join-<uuid>` (`seedLocalAccount`). Seed samt Funktion entfernen; `test/unit/http-gateway.test.mjs` (Z. 32, 120) und `auth-gateway.test.mjs` anpassen.
4. Spalten-Seed in `openRepositoryFor` (alle Seiten, nicht nur Board), nur wenn `meta.get('seeded')` fehlt. `src/data/` importiert kein i18n: Titel als Option `titles: () => string[]` übergeben. Kein `attachPersistence`, kein BroadcastChannel.
5. Standard-Labels: `ensureDefaultLabels` ist nicht atomar, zwei Nutzer beim Erststart erzeugen Doppel. Feste UUIDs je Standard-Label verwenden und `CONFLICT` ignorieren.

### Muster 8: Sitzungsablauf

- `HttpRepository` meldet 401 an einen `onUnauthenticated`-Handler und `markClosed('unauthenticated')`. Behandelt der Handler den Fall, bleibt das Promise **absichtlich offen** (die Seite navigiert weg). So zeigt keiner der vielen `catch`-Blöcke einen Toast oder rollt zurück. Ohne Handler (Tests) wird `UnauthenticatedError` geworfen. Auch `ServerAuthGateway.request` (Passwort ändern) nutzt denselben Handler.
- Nur die erste 401 zählt. Reihenfolge: Entwurf lesen (synchron), `clearSession`, `location.replace`.
- Auch beim Boot: Marker `mode:'server'` und `/me` liefert 401 -> `reason=expired` anhängen (heute nur `next`).
- Entwurf: `readTaskForm(form)` plus `{ accountId, path, kind, id, columnId, baseVersion, hadNewImages }`. Wiederherstellen: `renderEdit({ ...aktuellerTask, ...entwurf, version: baseVersion }, ...)`, danach `state.snapshot = ''`, damit `dirty()` wahr ist. Kontakt analog; dazu Basis-`version` beim Öffnen merken (heute `cur?.version`, überschreibt still).
- Reihenfolge Boot: erst `syncFromUrl()`, dann Entwurf anwenden.
- Abmelden löscht den Entwurf.

### Anti-Patterns to Avoid
- `catch` mit Rückfall auf IndexedDB oder Modus aus `localStorage` zur Laufzeit.
- Client-Snapshot an den Server zurückschicken (Undo nur per `undoId`).
- Permissive Bildprüfung per Umgebungsvariable in Produktion; nur per `createApp`-Parameter.
- Contract-Fälle ändern.

## Don't Hand-Roll

| Problem | Nicht bauen | Stattdessen | Warum |
|---------|-------------|-------------|-------|
| Fachlogik auf dem Server | eigene SQL-Updates je Route | `Repository` + `PgEngine` | Versionen, Kaskaden, Ordnung |
| Bytegrenze | eigener Stream-Zähler | `hono/body-limit` | behandelt Content-Length und chunked |
| Magic Bytes | zweite Implementierung | `magicMatches` exportieren | eine Regel |
| Anhangsformat | multipart-Parser | roher Body | gesperrt |
| Fehlerabbildung | Status-`if`s je Aufrufer | `wire.js` | beide Richtungen |

## Common Pitfalls

### 1. Globale Header überschreiben die Anhangs-Header
`createApp` setzt in `withHeaders` per `headers.set` CSP und `cache-control: no-store` auf **jede** Antwort. Sandbox-CSP und `immutable` wären wirkungslos. Fix: nur setzen, wenn die Antwort den Header noch nicht hat. Test auf alle vier Header. [VERIFIED: app.mjs, Experiment zum Überschreiben]

### 2. Contract-Suite gegen Magic Bytes und Allowlist
Vier Fälle nutzen `image/png` mit Bytes `[1]`, `[1,2,3,250]`, `[7,8,9]`; "meta: set/get" schreibt `x`. Fix: `createApp({ verifyImage, metaKeys })` mit strengen Defaults; der HTTP-Runner injiziert lockere Werte. Die strengen Regeln bekommen eigene HTTP-Tests.

Für den Browser-Lauf gilt dasselbe. Empfehlung: `tools/e2e-server.mjs` startet zusätzlich einen **Contract-Server auf Port 4175** mit eigener Wegwerf-DB, lockeren Abhängigkeiten und Test-Endpunkt `/__e2e/reset`; Teardown löscht beide. So bleibt Port 4174 streng und die Attachment-E2E echt.

### 3. Verbindungsabbruch nach frühem 413
Upload weit über dem Limit: Antwort 413 kommt an, der nächste Request auf derselben Keep-Alive-Verbindung scheiterte im Experiment mit `ECONNRESET` (`@hono/node-server` leert maximal 500 ms und schließt dann). Client prüft die Größe daher vorab; im Server-Test nur knapp über dem Limit senden oder danach neue Verbindung erwarten. `app.request` (ohne Content-Length) liefert ebenfalls korrekt 413. [VERIFIED: Experiment, Node 26.1]

### 4. Delete mit vielen Anhängen
Bis 50 MB werden unter dem globalen Lock in `undo_blobs` kopiert. Per `insert ... select` aus `attachment_blobs` geht es nicht mehr, weil der Hook nach dem Delete läuft; die Bytes aus dem Snapshot nehmen und mit einem Test (10 Anhänge) gegen `statement_timeout` absichern.

### 5. Boot- und Ladefehler bleiben unsichtbar
`bootPage` ruft `onReady` außerhalb von `try`: Seed- oder Ladefehler enden nur in der Konsole. `onReady` umschließen und `showBootError` nutzen; `err.remote` auf `auth.error.network` abbilden (heute `STORAGE_UNAVAILABLE` -> Browser-Speicher-Text).

### 6. Browser-Speicher-Texte im Servermodus
`reportStorageError` braucht den `remote`-Zweig (auch für `QUOTA`). Weitere Stellen: `task.error.save` in `dialog.js` (save, toggleSubtask), `storage.quota.export`, Dashboard-Erinnerung mit Link `/settings#daten`, `#daten` in `settings.html` (im HTML `hidden` starten), `initDataSettings` im Servermodus nicht aufrufen.

### 7. Gast-Nachweis
Ohne Marker prüft `/login` legitim `/api/auth/config`. Der E2E-Nachweis "Gast ruft nie /api" beginnt daher **nach** "Als Gast fortfahren". Konto-Nachweis: `indexedDB.databases()` enthält nach Login und allen Seiten kein `join-*` (frischer Kontext).

### 8. Entwurf und `pagehide`
Beim Redirect feuert `pagehide`, `deleteQueue.commit` sendet erneut und bekommt 401: Handler muss das still schlucken (offenes Promise, Muster 8).

### 9. Schein-Konflikte
Label-/Kontakt-Löschen und Neu-Nummerierung erhöhen Task-Versionen. Die UI lädt dabei neu; `adoptLabelOnlyVersion` im Dialog bleibt nötig. Kontakt-Zuweisungen haben kein Pendant, hier ist der 409 korrekt.

### 10. Vorhandene Fehlerverschlucker
- `delete-queue.js` ignoriert `NOT_FOUND`: bei `repo.remote` weiterwerfen.
- `dialog.js` `save()` wiederholt bei `NotFoundError` einmal und meldet dann `task.error.save`: vorher `tasks.get` prüfen, um "Task weg" (`server.gone.task`) von "Label weg" zu unterscheiden.
- `archive.js` `doDelete`: 404 aus `tasks.get` bleibt stumm; `undoToast`/`unarchive` ohne `catch`.
- `contacts/controller.js`: bei Konflikt wird der Dialog geschlossen; laut UI-SPEC offen lassen.
- `columns.js` `fail`, `labels-dialog.js`: `NOT_FOUND` -> `server.gone.column/label`.

### 11. Doppel-Submit
Kontakt-Formular hat keine `busy`-Sperre; Quick-Add und Task-Dialog haben eine. `aria-busy`/`aria-disabled` laut UI-SPEC ergänzen.

### 12. Weitere Kleinigkeiten
- `initBoard` lädt seriell (Spalten, Labels, Kontakte, je Spalte Tasks). Auf localhost unkritisch; `Promise.all` in `loadLookups` ist eine billige Verbesserung.
- `lint`, `check-deps`, `data-dom-free`-Test gelten für neue Dateien; `http-repository.js` darf beim Import keine Browser-Globals anfassen.
- Migrationstests und `compose.test.mjs` auf feste Migrations-/Tabellenlisten prüfen, wenn 0006 dazukommt.
- `immutable` + `private`: Nach Logout kann der Browser-Cache desselben Profils einen bekannten Content-Link noch liefern. Gesperrte Entscheidung, als Info in MORNING-CHECKS.

## Code Examples

### Contract-Runner über HTTP (in-process)

```js
// Muster: server/test/contract-pg.test.mjs + helpers/auth.mjs
const app = createApp({ sql: db.sql, config, hasher, verifyImage: () => true, metaKeys: [...DEFAULT_META_KEYS, 'x'] });
const cookie = cookieFrom(await signup(app, { name: 'C', email: 'c@example.de', password: 'sehr-langes-passwort-1' }));
const fetchImpl = (path, init = {}) => app.request(path, {
  ...init,
  headers: { ...init.headers, cookie, 'sec-fetch-site': 'same-origin' },
});
// je Fall: await resetDb(db.sql); create = async () => createHttpRepository({ fetchImpl })
```

Der Browser-Lauf folgt `test/contract/browser-runner.mjs` (Einspeisen per `page.route`), mit `createHttpRepository()` statt `openRepository`.

## State of the Art

Keine relevanten Änderungen: Der Stack ist seit Phase 8 bis 10 festgelegt und lokal installiert.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `keepalive`-`DELETE` wird in allen Zielbrowsern beim Verlassen zuverlässig zugestellt | Muster 3 | Gelöschte Karte kehrt zurück; E2E nur in Chromium, Rest Phase 14 |
| A2 | 50 MB Undo-Kopie bleibt auf der Zielhardware unter 15 s | Pitfall 4 | Löschen scheitert mit 503; per Test messen |

## Open Questions

Keine blockierenden. Aufteilung der Wellen (Empfehlung):
1. `wire.js`, Engine-Hook, 0006, `createApp`-Parameter und Header-Fix.
2. Entitäten-, Sonder-, Anhangs- und Undo-Routen mit HTTP-Tests.
3. `HttpRepository` + Contract-Runner grün.
4. Moduswechsel, Gateway-Umbau, Settings/Dashboard.
5. UI-Fehlerpfade, Move mit Version, `notify`, i18n.
6. AUTH-14.
7. Server-E2E (Contract-Browser, Zwei-Nutzer, Gast/Konto-Nachweise, axe).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | Server, Tests | ja | 26.1.0 | — |
| Docker | Test-Postgres (Port 55433) | ja (Daemon antwortet) | 29.6.1 | — |
| `server/node_modules` | Server-Tests | ja | siehe Stack | — |
| Microsoft Edge (Playwright-Kanal) | E2E | nicht erneut geprüft, Phase 10 lief damit | — | — |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test`; `@playwright/test` 1.66.1 |
| Config | `playwright.config.js`, `playwright.server.config.js` |
| Quick run | `npm run test:unit` (ohne Docker) |
| Server | `npm run db:test:up && npm run test:server:full` |
| Full suite | `npm test && npm run test:e2e:server` |

Achtung: `npm run test:server` überspringt ohne Docker still; im Phasen-Gate `test:server:full` verwenden. `npm test` enthält die Server-E2E nicht.

### Phase Requirements -> Test Map

| Req | Verhalten | Typ | Befehl (Datei) | Vorhanden |
|-----|-----------|-----|----------------|-----------|
| SYNC-01 | Contract-Suite über HTTP | Integration | `server/test/contract-http.db.test.mjs` | Wave 0 |
| SYNC-01 | Wire-Rundreise aller Fehlerklassen | Unit | `test/unit/wire.test.mjs` | Wave 0 |
| SYNC-01 | Browser-Lauf mit Cookie und Blob | E2E | `test/e2e-server/contract.spec.js` | Wave 0 |
| SYNC-01 | zwei Nutzer, ein Board; gleiche Version -> ein Sieger | E2E | `test/e2e-server/shared-board.spec.js` | Wave 0 |
| SYNC-03 | 409 -> Rollback, Ansage, Fokus auf Karte; schnelle Folge ohne Schein-Konflikt | E2E | `test/e2e-server/move-conflict.spec.js` | Wave 0 |
| SYNC-07 | Undo mit Anhängen und Zuweisungen; fremder Nutzer 404; TTL; zweiter Restore 409 | Integration | `server/test/undo.db.test.mjs` | Wave 0 |
| SYNC-07 | Meldung "bereits gelöscht" (Task, Kontakt) | E2E | `shared-board.spec.js` | Wave 0 |
| SYNC-08 | Magic Bytes, SVG, Größe, Anzahl, ohne Cookie 401, vier Header, Löschen entfernt Blobs | Integration | `server/test/attachments.db.test.mjs` | Wave 0 |
| SYNC-09 | `openRepositoryFor` Weiche, kein IDB-Zugriff | Unit | `test/unit/open-for-account.test.mjs` | Wave 0 |
| SYNC-09 | Gast ohne `/api`, Konto ohne `join-*`, Wechsel ohne Datenänderung | E2E | `test/e2e-server/mode.spec.js` | Wave 0 |
| AUTH-14 | 401 (`context.clearCookies()`) -> Hinweis, Rückkehr, Entwurf; fremdes Konto verwirft; fremde `next` abgelehnt | E2E | `test/e2e-server/session-expiry.spec.js` | Wave 0 |

Dazu: `default-deny.test.mjs` deckt neue Routen automatisch ab (vorhanden). axe auf Login mit Hinweis und auf Dialog mit Hinweis, DE/EN.

### Sampling Rate
- Pro Task-Commit: `npm run test:unit` plus die betroffene Server-Testdatei.
- Pro Welle: `npm run lint && npm run test:unit && npm run test:server:full`.
- Phasen-Gate: `npm test && npm run test:e2e:server` grün.

### Wave 0 Gaps
- [ ] Testdateien laut Tabelle
- [ ] `resetDb` um `undo_log`, `undo_blobs` erweitern
- [ ] Helfer: angemeldeter `fetchImpl` in `server/test/helpers/`
- [ ] Contract-Server (4175) und Teardown in `tools/`
- [ ] `test/unit/delete-queue.test.mjs`, `http-gateway.test.mjs`, `auth-gateway.test.mjs` anpassen

## Security Domain

### ASVS
| Kategorie | Trifft zu | Maßnahme |
|-----------|-----------|----------|
| V2 Authentication | ja | Phase 10, keine Änderung |
| V3 Session | ja | 401-Fluss, Marker löschen, neue Sitzung je Login |
| V4 Access Control | ja | Default-deny; Undo nur eigener `user_id` |
| V5 Validation | ja | `schema.js`, `isUuid`, Meta-Allowlist, `X-Join-Instance` geprüft |
| V6 Cryptography | nein | nichts Neues |
| V12 Files | ja | Body-Limit, Magic Bytes, kein SVG, `nosniff`, Sandbox-CSP |

### Threats
| Muster | STRIDE | Gegenmaßnahme |
|--------|--------|---------------|
| Aktive Inhalte als Anhang | Elevation | Typ-Allowlist, Magic Bytes, CSP-Sandbox (Pitfall 1) |
| Speicher-DoS durch Uploads/Undo | DoS | Limits vor dem Einlesen, TTL-Purge |
| SQL-Interna in Fehlern | Information Disclosure | `errorToWire` mit Feld-Allowlist |
| CSRF | Tampering | vorhandene Middleware, Ausnahme nur für Bildtypen |
| Open Redirect über `next` | Spoofing | `safeNext` |
| Entwurf bleibt für anderes Konto | Information Disclosure | `accountId`-Abgleich, bei Logout löschen |

## Sources

### Primary (HIGH)
- Codebase: `src/data/*`, `src/app/*`, `src/board/*`, `src/task/*`, `server/*`, `test/contract/*`, `tools/*`
- Installierte Quellen: `hono/body-limit`, `@hono/node-server` 2.2.0 (`getRequestListener`, `drainIncoming`)
- Eigenes Experiment (Node 26.1): Body-Limit 413, Verbindungsabbruch, Header-Überschreiben, Wildcard-Pfad
- `.planning/research/ARCHITECTURE.md` (REST-Tabelle, Undo, Snapshot)

## Metadata

**Confidence:** Stack HIGH (keine neuen Pakete), Architektur HIGH, Pitfalls HIGH (aus Code belegt; A1, A2 offen).
**Research date:** 2026-12-29. **Valid until:** solange `src/` und `server/` seit Phase 10 unverändert sind.
