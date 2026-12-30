# Phase 9: PgEngine und Server-Repository - Context

**Gathered:** 2026-12-25
**Status:** Ready for planning
**Mode:** Autonom (Lauf Phasen 9–14). Infrastruktur-Phase ohne Nutzeroberfläche; Entscheidungen aus `.planning/research/ARCHITECTURE.md` und `PITFALLS.md` übernommen, nicht interaktiv abgefragt.

<domain>
## Phase Boundary

Der Server instanziiert dasselbe `Repository` (`src/data/repository.js`) über einer neuen `PgEngine` (`server/db/pg-engine.mjs`) mit PostgreSQL als Speicher. Die bestehende Contract-Suite (`test/contract/cases.mjs`) läuft direkt gegen `Repository + PgEngine` grün (ohne HTTP, ohne Auth). Dazu: Entitäten-Schema als neue Migration, `change_log` mit Triggern, Parallelitätsnachweise, DOM-Freiheit von `src/data/` per Test. Requirement: SRV-04.

Nicht in dieser Phase: HTTP-Routen, `HttpRepository`, Auth/Sessions (`0003_auth`), Undo-Log-Tabellen (`undo_log`/`undo_blobs` kommen mit den DELETE-Routen in Phase 11), `/api/changes` (Phase 12).

</domain>

<decisions>
## Implementation Decisions

### Schema und Migration
- `0001_init.sql` bleibt unverändert (Checksumme ist gesperrt). Entitäten kommen in **`server/migrations/0002_entities.sql`**: `columns`, `labels`, `contacts`, `tasks`, `attachments`, `attachment_blobs`, `change_log` plus Trigger; ggf. Anpassung von `meta` (Wertspalte für JSON-Werte des Repository-`meta`-Stores), ohne `schema_origin` zu verlieren.
- Schema gemäß Skizze in ARCHITECTURE.md (Abschnitt „DB-Schema aus den Entitäten“): `sort_key text COLLATE "C"` (Pflicht), `timestamptz` ↔ ISO-String ms-genau, `label_ids`/`assignee_ids` als `uuid[]` ohne FK (Reihenfolge bleibt erhalten), `subtasks jsonb`, `due_date` passend zum Record-Format (Planner prüft gegen `schema.js`, ob `date` oder `text`).
- `UNIQUE ... WHERE is_done` als partieller Index für „höchstens eine Erledigt-Spalte“; Reihenfolge `#clearOtherDone` vor `put` im Spike prüfen.
- Exakte Spalten/Felder richten sich nach `src/data/schema.js` (Quelle der Wahrheit), nicht nach der Skizze, wo beide abweichen. Mapper Row ↔ Record verlustfrei (Round-Trip-Test).
- Eine Instanz = ein Board, keine `board_id`.

### PgEngine-Semantik
- `tx(storeNames, mode, fn)` über `sql.begin()`. `readwrite`: zuerst `pg_advisory_xact_lock(<feste Konstante>)` (globaler Schreib-Lock, serialisiert wie IndexedDB), danach `set_config('join.by', instanceId, true)`. `readonly`: `REPEATABLE READ READ ONLY`.
- `StoreApi`: `get`, `put` (`INSERT ... ON CONFLICT (id) DO UPDATE`), `delete`, `clear`, `getAll`, `getAllByIndex` mit denselben Index-Namen und derselben Sortierung wie `STORE_DEFS` (IDB-Schlüsselordnung, Code-Unit-Vergleich → `COLLATE "C"`).
- Fehler in `fn` → Rollback; Datenbank nicht erreichbar → `StorageUnavailableError` aus `src/data/errors.js`.
- `new Repository(new PgEngine(sql, { by }), { now, uuid })` pro Aufruf, kein Singleton; `channel` bleibt `null`.
- Blobs (`attachments`): Bytes in `attachment_blobs` (bytea), Metadaten getrennt; Engine liefert dem Repository `Blob` zurück wie IDB.

### change_log
- Trigger `AFTER INSERT OR UPDATE OR DELETE` auf allen fünf Entitätstabellen schreiben `(entity, id, op, by)`; `by` aus `current_setting('join.by', true)`. Atomar mit der Änderung, deckt Kaskaden ab.
- Invariante dokumentieren und testen: Wegen des Advisory-Locks entspricht Commit-Reihenfolge der `seq`-Reihenfolge.

### Tests
- Neuer Runner (z. B. `server/test/contract-pg.test.mjs`) importiert `test/contract/cases.mjs` unverändert; `create()` setzt die Test-DB zurück (`TRUNCATE ... RESTART IDENTITY CASCADE`), serielle Ausführung. Läuft gegen `db-test` (55433) über die bestehenden Test-DB-Helfer; ohne Postgres sauber übersprungen, mit `REQUIRE_DB=1` Pflicht.
- Parallelität: zwei Updates mit gleicher Version → genau ein Sieger, ein `ConflictError`; `Promise.all`-Verschiebungen in dieselbe Spalte → eindeutige, deterministische `sort_key`-Reihenfolge.
- change_log-Tests: jede Änderung inkl. Kaskaden, aufsteigende `seq`, richtige Urheber-Instanz.
- Unit-Test: alle Module unter `src/data/` (außer `idb-engine.js`/`storage.js`, falls sie Browser-APIs nur zur Laufzeit nutzen — Planner prüft) sind in Node ohne DOM-Globals importierbar.
- Contract-Fälle nur per Fähigkeits-Flag anpassen, falls zwingend; Fälle selbst nicht ändern.

### Claude's Discretion
- Dateiaufteilung (`pg-engine.mjs`, `mappers.mjs`), Lock-Konstante, Testhelfer-Details, Spike-Form (Wegwerf-Test oder erster Plan).

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/data/repository.js` (gesamte Fachlogik), `schema.js` (`STORE_DEFS`), `errors.js`, `fractional-index.js`, `memory-engine.js` (Referenz-Engine inkl. `compareKeys`).
- `test/contract/cases.mjs` + `assert.mjs` (importfrei, bekommt `{ create, assert }`).
- `server/db/pool.mjs`, `server/db/migrate.mjs` (Checksummen, Advisory-Lock), `server/test/helpers/test-db.mjs` (Test-DB pro Lauf, Port-Schutz).

### Established Patterns
- postgres.js Tagged Templates, `tx.unsafe` nur für Migrationsdateien.
- Server-Tests unter `server/test/*.test.mjs`, gestartet über `tools/run-server-tests.mjs`; `REQUIRE_DB=1` erzwingt DB.
- Abhängigkeits-Gate `tools/check-deps.mjs`: Server darf nur `hono`, `@hono/node-server`, `postgres` importieren; `src/data` bleibt abhängigkeitsfrei.

### Integration Points
- Server importiert `../src/data/*.js` direkt (kein Kopieren).
- Spätere Phasen: Routen (11) und Poller (12) bauen auf `PgEngine` und `change_log` auf.

</code_context>

<specifics>
## Specific Ideas

Research-Flag der Roadmap: Spike nötig zu `sql.begin`, `set_config(..., true)`, `pg_advisory_xact_lock`, Trigger mit `INSERT ... ON CONFLICT` (feuert als INSERT oder UPDATE), Reihenfolge `#clearOtherDone` gegen den partiellen Unique-Index.

</specifics>

<deferred>
## Deferred Ideas

- `undo_log`/`undo_blobs` → Phase 11 (DELETE-Routen).
- `users`/`sessions` → Phase 10.
- `/api/changes`, Aufbewahrung/Bereinigung des `change_log` → Phase 12.
- GIN-Index auf `label_ids` → erst bei Bedarf (MCP, v3).

</deferred>
