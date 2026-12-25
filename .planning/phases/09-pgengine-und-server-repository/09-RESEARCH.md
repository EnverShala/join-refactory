# Phase 9: PgEngine und Server-Repository - Research

**Researched:** 2026-12-25
**Domain:** PostgreSQL-Engine (postgres.js 4.3.0) hinter dem bestehenden `Repository`, Schema-Migration, `change_log`, Parallelität
**Confidence:** HIGH (die Kernaussagen sind per Wegwerf-Prototyp gegen `db-test` belegt: 42 von 42 Contract-Fällen laufen unverändert grün)

## Summary

Die Phase ist gut machbar. Ich habe im Scratch-Verzeichnis (außerhalb des Repos, nichts committet) eine vollständige Migration `0002` und eine `PgEngine` als Prototyp gebaut und die **unveränderte** `test/contract/cases.mjs` dagegen laufen lassen: **42/42 grün, ohne Fähigkeits-Flags** (Laufzeit ca. 3 s inkl. DB-Anlage). Die Suite braucht weder `channel` noch eine echte `close()`-Semantik der Engine: `repo.close()` und `markClosed` arbeiten nur mit dem `#closed`-Flag im `Repository`, `engine.close()` darf ein No-op sein. Blobs funktionieren, weil Node ein globales `Blob` hat und `bytea` als `Buffer` zurückkommt.

Der Spike hat drei Dinge gefunden, die der Plan zwingend berücksichtigen muss. (1) Ein **partieller Unique-Index** `UNIQUE (is_done) WHERE is_done` bricht `setDoneColumn`: Die Methode schreibt in `byOrder`-Reihenfolge, und liegt die neue Erledigt-Spalte vor der alten, entstehen kurzzeitig zwei `true`-Zeilen (`CONFLICT`). Das ist von der Contract-Suite **nicht** abgedeckt, sondern nur von `test/unit/repository-memory.test.mjs`. Lösung: eine **deferrable Exclusion-Constraint** (Prüfung erst beim Commit), siehe Pitfall 1. (2) `Repository.replaceAll`/`clearAll` leeren den `meta`-Store komplett (`s.meta.clear()`) und würden die Infrastruktur-Zeile `schema_origin` löschen; die Engine muss reservierte Schlüssel verbergen. (3) Das Datum `due_date` (Typ `date`) kommt in postgres.js 4 als JS-`Date` zurück; es muss per `to_char` als Text gelesen werden. Außerdem ist `sql.array()` in v4 entfernt (Arrays werden direkt übergeben) und `bigserial`/`bigint` kommen als **String**.

Parallelität und `change_log` verhalten sich wie in ARCHITECTURE.md beschrieben: Zwei Updates mit gleicher Version ergeben einen Sieger und einen `CONFLICT` mit `currentVersion`; zwölf parallele `moveTask` in dieselbe Spalte ergeben 13 eindeutige, streng aufsteigende `sort_key`, und die Endreihenfolge ist exakt die Umkehrung der Commit-Reihenfolge (aus `change_log.seq` ablesbar), also deterministisch nachweisbar.

**Primary recommendation:** `server/migrations/0002_entities.sql` (Referenz unten) + `server/db/pg-engine.mjs` und `server/db/mappers.mjs` bauen, `test/contract/cases.mjs` unverändert gegen `Repository + PgEngine` laufen lassen, `columns_one_done` als deferrable Exclusion-Constraint statt als partiellen Unique-Index anlegen und die Zusatztests (setDoneColumn beide Richtungen, Parallelität, change_log, DOM-Freiheit) ergänzen.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Schema und Migration**
- `0001_init.sql` bleibt unverändert (Checksumme ist gesperrt). Entitäten kommen in **`server/migrations/0002_entities.sql`**: `columns`, `labels`, `contacts`, `tasks`, `attachments`, `attachment_blobs`, `change_log` plus Trigger; ggf. Anpassung von `meta` (Wertspalte für JSON-Werte des Repository-`meta`-Stores), ohne `schema_origin` zu verlieren.
- Schema gemäß Skizze in ARCHITECTURE.md (Abschnitt „DB-Schema aus den Entitäten“): `sort_key text COLLATE "C"` (Pflicht), `timestamptz` ↔ ISO-String ms-genau, `label_ids`/`assignee_ids` als `uuid[]` ohne FK (Reihenfolge bleibt erhalten), `subtasks jsonb`, `due_date` passend zum Record-Format (Planner prüft gegen `schema.js`, ob `date` oder `text`).
- `UNIQUE ... WHERE is_done` als partieller Index für „höchstens eine Erledigt-Spalte“; Reihenfolge `#clearOtherDone` vor `put` im Spike prüfen.
- Exakte Spalten/Felder richten sich nach `src/data/schema.js` (Quelle der Wahrheit), nicht nach der Skizze, wo beide abweichen. Mapper Row ↔ Record verlustfrei (Round-Trip-Test).
- Eine Instanz = ein Board, keine `board_id`.

**PgEngine-Semantik**
- `tx(storeNames, mode, fn)` über `sql.begin()`. `readwrite`: zuerst `pg_advisory_xact_lock(<feste Konstante>)` (globaler Schreib-Lock, serialisiert wie IndexedDB), danach `set_config('join.by', instanceId, true)`. `readonly`: `REPEATABLE READ READ ONLY`.
- `StoreApi`: `get`, `put` (`INSERT ... ON CONFLICT (id) DO UPDATE`), `delete`, `clear`, `getAll`, `getAllByIndex` mit denselben Index-Namen und derselben Sortierung wie `STORE_DEFS` (IDB-Schlüsselordnung, Code-Unit-Vergleich → `COLLATE "C"`).
- Fehler in `fn` → Rollback; Datenbank nicht erreichbar → `StorageUnavailableError` aus `src/data/errors.js`.
- `new Repository(new PgEngine(sql, { by }), { now, uuid })` pro Aufruf, kein Singleton; `channel` bleibt `null`.
- Blobs (`attachments`): Bytes in `attachment_blobs` (bytea), Metadaten getrennt; Engine liefert dem Repository `Blob` zurück wie IDB.

**change_log**
- Trigger `AFTER INSERT OR UPDATE OR DELETE` auf allen fünf Entitätstabellen schreiben `(entity, id, op, by)`; `by` aus `current_setting('join.by', true)`. Atomar mit der Änderung, deckt Kaskaden ab.
- Invariante dokumentieren und testen: Wegen des Advisory-Locks entspricht Commit-Reihenfolge der `seq`-Reihenfolge.

**Tests**
- Neuer Runner (z. B. `server/test/contract-pg.test.mjs`) importiert `test/contract/cases.mjs` unverändert; `create()` setzt die Test-DB zurück (`TRUNCATE ... RESTART IDENTITY CASCADE`), serielle Ausführung. Läuft gegen `db-test` (55433) über die bestehenden Test-DB-Helfer; ohne Postgres sauber übersprungen, mit `REQUIRE_DB=1` Pflicht.
- Parallelität: zwei Updates mit gleicher Version → genau ein Sieger, ein `ConflictError`; `Promise.all`-Verschiebungen in dieselbe Spalte → eindeutige, deterministische `sort_key`-Reihenfolge.
- change_log-Tests: jede Änderung inkl. Kaskaden, aufsteigende `seq`, richtige Urheber-Instanz.
- Unit-Test: alle Module unter `src/data/` (außer `idb-engine.js`/`storage.js`, falls sie Browser-APIs nur zur Laufzeit nutzen — Planner prüft) sind in Node ohne DOM-Globals importierbar.
- Contract-Fälle nur per Fähigkeits-Flag anpassen, falls zwingend; Fälle selbst nicht ändern.

### Claude's Discretion
- Dateiaufteilung (`pg-engine.mjs`, `mappers.mjs`), Lock-Konstante, Testhelfer-Details, Spike-Form (Wegwerf-Test oder erster Plan).

### Deferred Ideas (OUT OF SCOPE)
- `undo_log`/`undo_blobs` → Phase 11 (DELETE-Routen).
- `users`/`sessions` → Phase 10.
- `/api/changes`, Aufbewahrung/Bereinigung des `change_log` → Phase 12.
- GIN-Index auf `label_ids` → erst bei Bedarf (MCP, v3).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SRV-04 | Der Server nutzt dieselbe Repository-Fachlogik wie das Frontend über eine Postgres-Engine; die bestehende Contract-Suite läuft grün gegen Postgres direkt | Prototyp: 42/42 Fälle unverändert grün; Schema-Referenz, Engine-Gerüst, Mapping-Tabelle, Fehlerabbildung, Testarchitektur unten |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Ausgaben an den Nutzer ausschließlich auf Deutsch (auch Kommentare im neuen Code sind in diesem Projekt deutsch).
- Server darf nur `hono`, `@hono/node-server`, `postgres` importieren (`tools/check-deps.mjs`); `src/data` bleibt abhängigkeitsfrei und DOM-frei. Neue Dateien unter `server/` und die von dort erreichbaren `src/data/*.js` unterliegen der Allowlist (relative Importe und `node:` sind erlaubt).
- Keine Laufzeit-Abhängigkeiten ergänzen; keine neuen Pakete in dieser Phase nötig (siehe Package Legitimacy Audit).
- Datenschutz: `change_log` speichert nur `entity`, `id`, `op`, `by` (Instanz-ID) und Zeitstempel, nie Inhalte.
- GSD-Workflow: Änderungen am Repo nur über GSD-Befehle (Planer/Executor), nicht direkt.
- Vorhandene Konventionen: `// @ts-check` und JSDoc in `src/data`, `node:test` + `node:assert/strict`, DB-Tests mit `describe(..., { skip: await dbSkipReason() })`, `REQUIRE_DB=1` erzwingt die DB.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Fachlogik (Validierung, Versionen, Order, Kaskaden, Ereignisse) | geteilter Code `src/data/repository.js` | — | Bleibt die einzige Implementierung; der Server instanziiert sie nur |
| Transaktion, Schreib-Lock, Row-Mapping, Fehlerabbildung | Server (`server/db/pg-engine.mjs`) | PostgreSQL | Engine-Schnittstelle ist die einzige Stelle, die SQL kennt |
| Atomares Änderungsprotokoll (`change_log`) | PostgreSQL (Trigger) | PgEngine setzt `join.by` | Atomar mit der Datenänderung, deckt Kaskaden und spätere Fremdschreiber ab |
| Invariante „höchstens eine Erledigt-Spalte“ | PostgreSQL (Constraint) | Repository (`#clearOtherDone`) | Zweite Verteidigungslinie in der DB; fachlich bleibt das Repository führend |
| Blob-Speicherung | PostgreSQL (`bytea`, eigene Tabelle) | PgEngine (Blob ↔ Buffer) | Metadaten-Listen ziehen nie Bytes |
| Schema-Evolution | Migrationsrunner (`server/db/migrate.mjs`) | — | Bestehender Runner mit Checksummen, `0002` ist rein additiv |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `postgres` (postgres.js) | 4.3.0, bereits in `server/package.json` gepinnt | Treiber, `sql.begin`, Tagged Templates | Projektentscheidung, in der Allowlist; `[VERIFIED: server/node_modules/postgres/package.json]` |
| PostgreSQL | 18.7 (Docker `postgres:18.7-bookworm`) | Speicher | Läuft als `db-test` auf 127.0.0.1:55433, healthy `[VERIFIED: docker ps, docker-compose.yml]` |
| Node | 26.1.0 lokal (`engines` >= 24) | Laufzeit, `node:test`, globales `Blob` | `[VERIFIED: node --version]` |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `node:test` / `node:assert/strict` | eingebaut | Runner für Contract- und Engine-Tests | Wie bestehende Server-Tests |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Deferrable Exclusion-Constraint | Partieller Unique-Index + Umbau von `setDoneColumn` im geteilten `repository.js` | Der Index ist die Wortlaut-Entscheidung aus CONTEXT, zwingt aber zu einer Änderung der geteilten Fachlogik (put-Reihenfolge). Die Constraint hält `repository.js` unverändert und die Engine IDB-gleich tolerant für Zwischenzustände. Empfehlung: Exclusion (Pitfall 1) |
| `meta` per `ALTER ... TYPE jsonb` | eigene Tabelle `repo_meta` | `repo_meta` braucht keinen Reserved-Key-Schutz, weicht aber von ARCHITECTURE.md ab. Empfehlung: `ALTER` plus Schutz in der Engine |

**Installation:** keine. `npm --prefix server ci` ist bereits Voraussetzung von Phase 8.

**Version verification:** `postgres` 4.3.0 ist aus `server/node_modules/postgres/package.json` gelesen; keine neue Installation.

## Package Legitimacy Audit

Diese Phase installiert **keine neuen Pakete**. `postgres@4.3.0` ist seit Phase 8 gepinnt und in `tools/check-deps.mjs` allowlisted. slopcheck ist daher nicht erforderlich.

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| postgres | npm | bestehend (Phase 8) | n/a | github.com/porsager/postgres | nicht nötig (kein neuer Install) | Approved (bereits im Repo) |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
Test (heute) / HTTP-Route (Phase 11)
        │  new Repository(new PgEngine(sql, { by }), { now, uuid })   (pro Aufruf, channel = null)
        ▼
Repository (src/data/repository.js, unverändert)
   Validierung · Version · #place/Fractional Index · Kaskaden · Ereignisliste
        │  engine.tx(storeNames, 'readonly' | 'readwrite', fn)
        ▼
PgEngine.tx ── readwrite ─► sql.begin  (READ COMMITTED)
        │                      1. select pg_advisory_xact_lock(<Konstante>::bigint)
        │                      2. select set_config('join.by', by, true)
        │                      3. fn(stores)  ── StoreApi → mappers (Record ⇄ Row)
        │                      4. Commit (deferrable Constraints prüfen hier) / Rollback bei Fehler
        └─ readonly ─► sql.begin('isolation level repeatable read read only')
        ▼
PostgreSQL: columns · labels · contacts · tasks · attachments · attachment_blobs · meta
        │  Row-Trigger AFTER INSERT/UPDATE/DELETE (inkl. Kaskaden, ON CONFLICT DO UPDATE)
        ▼
change_log (seq bigserial, entity, id, op i/u/d, by, at)   ← Commit-Reihenfolge = seq-Reihenfolge (Lock)
        │
        ▼ Fehler: mapPgError → NotFound/Conflict/Validation/Quota/StorageUnavailable (RepositoryError bleibt unverändert)
```

### Recommended Project Structure
```
server/
├── migrations/0002_entities.sql      # NEU, additiv (0001 bleibt gesperrt)
├── db/pg-engine.mjs                  # NEU: PgEngine, mapPgError, Lock-Konstante
├── db/mappers.mjs                    # NEU: reine Row<->Record-Funktionen (ohne DB testbar)
└── test/
    ├── helpers/pg-repo.mjs           # NEU: DB + reset() + create() für die DB-Tests
    ├── contract-pg.test.mjs          # NEU: cases.mjs unverändert (SC1)
    ├── pg-engine.db.test.mjs         # NEU: Zusatzfälle (setDone, replaceAll, clearAll, Rollback, Fehler)
    ├── pg-concurrency.db.test.mjs    # NEU: SC2
    ├── change-log.db.test.mjs        # NEU: SC3
    └── mappers.test.mjs / pg-errors.test.mjs   # NEU: ohne DB
test/unit/data-dom-free.test.mjs      # NEU: SC4 (ohne DB, läuft in npm run test:unit)
```

### Referenz: `0002_entities.sql` (im Prototyp gegen echte `runMigrations` angewandt, idempotent beim Zweitlauf)

```sql
-- 0002: Entitäten, change_log, Trigger (Phase 9)
alter table meta alter column value type jsonb using to_jsonb(value);   -- schema_origin bleibt "join-v2"

create table columns (
  id uuid primary key, title text not null, sort_key text collate "C" not null,
  is_done boolean not null default false,
  wip_limit integer check (wip_limit between 1 and 99),
  version integer not null check (version >= 1),
  created_at timestamptz not null, updated_at timestamptz not null
);
create index columns_sort on columns (sort_key, id);
-- höchstens eine Erledigt-Spalte; deferrable, damit setDoneColumn in beliebiger Put-Reihenfolge funktioniert
alter table columns add constraint columns_one_done exclude (is_done with =) where (is_done) deferrable initially deferred;

create table labels   (id uuid primary key, name text not null, color text not null, version integer not null check (version >= 1), created_at timestamptz not null, updated_at timestamptz not null);
create table contacts (id uuid primary key, name text not null, email text not null default '', phone text not null default '', version integer not null check (version >= 1), created_at timestamptz not null, updated_at timestamptz not null);

create table tasks (
  id uuid primary key, title text not null, description text not null default '',
  column_id uuid not null references columns(id), sort_key text collate "C" not null,
  priority text not null check (priority in ('urgent','medium','low')),
  due_date date, archived boolean not null default false,
  label_ids uuid[] not null default '{}', assignee_ids uuid[] not null default '{}',
  subtasks jsonb not null default '[]',
  version integer not null check (version >= 1), created_at timestamptz not null, updated_at timestamptz not null
);
create index tasks_column_sort on tasks (column_id, sort_key, id);   -- KEIN Unique auf (column_id, sort_key), siehe Pitfall 5

create table attachments (
  id uuid primary key, task_id uuid not null references tasks(id) on delete cascade,
  name text not null, type text not null, size integer not null check (size >= 0),
  version integer not null check (version >= 1), created_at timestamptz not null, updated_at timestamptz not null
);
create index attachments_task on attachments (task_id, id);
create table attachment_blobs (attachment_id uuid primary key references attachments(id) on delete cascade, data bytea not null);

create table change_log (
  seq bigserial primary key, entity text not null, id uuid not null,
  op char(1) not null check (op in ('i','u','d')), by text, at timestamptz not null default now()
);
create function log_change() returns trigger language plpgsql as $$
begin
  insert into change_log (entity, id, op, by)
  values (tg_table_name, case when tg_op = 'DELETE' then old.id else new.id end,
          lower(left(tg_op, 1)), nullif(current_setting('join.by', true), ''));   -- nullif: siehe Pitfall 3
  return null;
end $$;
create trigger columns_log after insert or update or delete on columns for each row execute function log_change();
-- ebenso: labels_log, contacts_log, tasks_log, attachments_log (nicht auf attachment_blobs, nicht auf meta)
```

Wichtig: Die Datei bleibt LF-only (`.gitattributes` setzt `*.sql text eol=lf`) und wird per `tx.unsafe(text)` als Mehrfach-Statement mit `$$`-Funktionskörper ausgeführt; das funktioniert (Prototyp). `0002` darf nach dem Anwenden nie mehr geändert werden (Checksumme).

### Row ↔ Record Abbildung (aus `schema.js` / `repository.js` abgeleitet, im Prototyp getestet)

| Store | Record-Feld → Spalte | Besonderheiten |
|-------|---------------------|----------------|
| columns | `id, title, order→sort_key, isDone→is_done, wipLimit→wip_limit, version, createdAt→created_at, updatedAt→updated_at` | `wipLimit` ist `null` oder 1..99 |
| labels | `id, name, color, version, createdAt, updatedAt` | — |
| contacts | `id, name, email, phone, version, createdAt, updatedAt` | `email`/`phone` sind `''` statt null |
| tasks | `id, title, description, columnId→column_id, order→sort_key, priority, dueDate→due_date, archived, labelIds→label_ids, assigneeIds→assignee_ids, subtasks, version, createdAt, updatedAt` | `dueDate` als Text `YYYY-MM-DD` lesen: `to_char(due_date,'YYYY-MM-DD')` (postgres.js 4 liefert `date` sonst als JS-`Date`, das `[VERIFIED: Spike]` ist `2026-03-05T00:00:00.000Z`); Schreiben als String ist ok. Gültige Jahre sind 0100..9999 (siehe `dueDate()` in `schema.js`) |
| attachments | `id, taskId→task_id, name, type, size, version, createdAt, updatedAt` plus `blob` aus `attachment_blobs.data` | `put`: `Buffer.from(await record.blob.arrayBuffer())`; Lesen: `new Blob([row.data], { type: row.type })`. `type`/`size` stehen im Record (von `validateRecord` gesetzt) und werden aus den Spalten gelesen |
| meta | `{ key, value }` | `value` ist beliebiges JSON: schreiben mit `${JSON.stringify(value ?? null)}::jsonb` (**nicht** `sql.json(null)`, das ergibt SQL-NULL und `23502`); lesen liefert das geparste JSON |

- Zeitstempel: ISO-String als Parameter schreiben (impliziter Cast zu `timestamptz`), `row.created_at.toISOString()` lesen. Round-Trip ms-genau `[VERIFIED: Spike, 2026-12-31T23:59:59.999Z]`.
- `uuid[]`: JS-Array direkt übergeben und lesen (Reihenfolge bleibt, leeres Array ok) `[VERIFIED: Spike]`. `sql.array()` existiert in v4 nicht mehr (`ARRAY_REMOVED`).
- `jsonb` (`subtasks`): schreiben mit `tx.json(array)`; Array-Reihenfolge bleibt, **Objekt-Schlüsselreihenfolge nicht** (jsonb sortiert nach Länge/Alphabet). `assert.deepEqual` in `assert.mjs` und `node:assert/strict` sind schlüsselreihenfolge-unabhängig, daher unkritisch; nur `JSON.stringify`-Vergleiche würden stolpern.
- Mapper erzeugen die Record-Felder in fester Reihenfolge und ohne zusätzliche Felder (das `Repository` validiert beim Restore mit `unknown_field`).

### Sortierung und Indizes (IDB-Parität)

| `STORE_DEFS`-Zugriff | SQL | Hinweis |
|----------------------|-----|---------|
| `getAll()` auf jeder Entität | `order by id` | IDB sortiert nach Primärschlüssel; `uuid` vergleicht byteweise = Hex-Text bei Kleinbuchstaben (`isUuid` erzwingt Kleinbuchstaben) |
| `columns.getAllByIndex('byOrder')` | `order by sort_key, id` | `COLLATE "C"` über die Spalte; Tiebreaker `id` wie IDB |
| `tasks.getAllByIndex('byColumn', eq)` | `where column_id = $1 order by sort_key, id` | Ohne `eq`: `order by column_id, sort_key, id` |
| `attachments.getAllByIndex('byTask', eq)` | `where task_id = $1 order by id` | Ohne `eq`: `order by task_id, id` |
| `meta.getAll()` | `order by key` | ohne reservierte Schlüssel |

Unbekannte Indexnamen und Stores außerhalb von `storeNames` müssen wie in `MemoryEngine` werfen (`unknown index`, `store X not in transaction`; Proxy-Muster). Schreibzugriffe in `readonly` werfen `readonly transaction`.

### PgEngine-Gerüst (Prototyp, 42/42 Contract-Fälle grün)

```js
// server/db/pg-engine.mjs (Kern; SQL je Store über mappers.mjs)
import { RepositoryError } from '../../src/data/errors.js';

const WRITE_LOCK = 1246710095n;   // NICHT 1246710094 (Migrationsrunner)

export class PgEngine {
  #sql; #by;
  /** @param {import('postgres').Sql} sql @param {{ by?: string | null }} [o] */
  constructor(sql, { by = null } = {}) { this.#sql = sql; this.#by = typeof by === 'string' ? by.slice(0, 64) : null; }

  async tx(storeNames, mode, fn) {
    const write = mode === 'readwrite';
    const run = async (tx) => {
      if (write) {
        await tx`select pg_advisory_xact_lock(${WRITE_LOCK}::bigint)`;      // erstes Statement
        await tx`select set_config('join.by', ${this.#by ?? ''}, true)`;     // transaktionslokal
      }
      return fn(makeStores(tx, storeNames, write));                          // nur tx verwenden, nie sql
    };
    try {
      return await (write ? this.#sql.begin(run) : this.#sql.begin('isolation level repeatable read read only', run));
    } catch (e) { throw mapPgError(e); }                                     // RepositoryError bleibt unverändert
  }
  close() {}                                                                 // Pool gehört der App
}
```

### Anti-Patterns to Avoid
- **`REPEATABLE READ`/`SERIALIZABLE` für `readwrite`:** Der Snapshot entsteht beim ersten Statement, also *vor* dem Warten auf den Advisory-Lock; der Tx würde veraltete Zeilen sehen. `readwrite` bleibt `READ COMMITTED` (Default, per Spike bestätigt).
- **Innerhalb von `fn` `sql` statt `tx` benutzen:** zweite Verbindung, Deadlock-Gefahr bei erschöpftem Pool und außerhalb der Transaktion.
- **`sql.end()` in `engine.close()`:** Die Engine ist pro Request billig und der Pool gehört der App.
- **`TRUNCATE` in der Engine für `clear()`:** feuert keine Row-Trigger (kein `change_log`); `delete from` nutzen.
- **UNIQUE auf `(column_id, sort_key)`:** bricht den Contract-Fall „gleiche order-Schlüssel werden neu nummeriert“ (zwei Tasks mit `a0`).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Serialisierung der Schreib-Transaktionen | eigene JS-Queue/Mutex im Prozess | `pg_advisory_xact_lock` in der DB | Funktioniert über mehrere Server-Prozesse und Tests; gibt sich am Tx-Ende frei |
| Änderungsprotokoll | Protokollieren im `Repository`/in Routen | DB-Trigger auf den Entitätstabellen | Atomar, deckt Kaskaden und spätere Fremdschreiber ab |
| Invariante „eine Erledigt-Spalte“ | Prüfung nur im Code | Exclusion-Constraint plus vorhandenes `#clearOtherDone` | Zweite Verteidigungslinie |
| Fachlogik (Validierung, Order, Kaskaden) in SQL | Neuschreiben | bestehendes `Repository` | Parität per Konstruktion (ARCHITECTURE.md) |
| Blob-Transport | Base64 in JSON/Text | `bytea` mit `Buffer` | Kein +33 %, Treiber liefert `Buffer` direkt |

**Key insight:** Die Engine ist ein dünner, dummer Speicher-Adapter. Alles Fachliche bleibt im geteilten `Repository`; die Engine liefert nur Transaktions-/Lock-Semantik, Mapping und Fehlerabbildung.

## Runtime State Inventory

Nicht zutreffend (kein Rename/Refactor). Einzige Bestandsdaten: Zeile `meta('schema_origin','join-v2')` aus `0001` (überlebt `ALTER ... USING to_jsonb(value)` als JSON-String `"join-v2"`; `select value from meta where key='schema_origin'` liefert in postgres.js weiterhin `'join-v2'`, daher bleiben `test-db.test.mjs` und `migrate.db.test.mjs` unverändert grün `[VERIFIED: Spike mit echtem runMigrations]`).

## Common Pitfalls

### Pitfall 1: Partieller Unique-Index bricht `setDoneColumn`
**What goes wrong:** `setDoneColumn(A)` mit `B` als aktueller Erledigt-Spalte, wobei `A` in `byOrder` vor `B` steht: Das Repository schreibt zuerst `A.isDone = true` (B ist noch `true`) → Unique-Verletzung `23505` → `CONFLICT`. `[VERIFIED: Spike, Ergebnis err CONFLICT]`.
**Why it happens:** `setDoneColumn` iteriert in Sortierreihenfolge und schreibt die geänderten Spalten einzeln. IDB/Memory prüfen keine Zwischenzustände. Die Contract-Suite deckt `setDoneColumn` nicht ab, `repository-memory.test.mjs` nur eine Richtung (a→b).
**How to avoid:** `columns_one_done` als **deferrable Exclusion-Constraint** anlegen (`exclude (is_done with =) where (is_done) deferrable initially deferred`, kein Extension nötig). Dann klappt `setDoneColumn` in beiden Richtungen `[VERIFIED: Spike]`, `create`/`update` mit `isDone` (clear-first) ebenso, und zwei Erledigt-Spalten in einem Tx scheitern beim **Commit** mit `23P01` → `ConflictError` (reason `constraint`), ohne Rest (`replaceAll` mit zwei Erledigt-Spalten: Rollback, vorherige Daten unverändert `[VERIFIED: Spike]`). Die Entscheidung weicht vom Wortlaut „partieller Index“ in CONTEXT ab (Absicht „DB erzwingt höchstens eine“ bleibt); der Plan soll das im SUMMARY/MORNING-CHECKS festhalten. Fallback, falls die Constraint abgelehnt wird: partieller Index plus Umbau von `setDoneColumn` (zuerst alle `isDone → false`-Puts, Rückgabe-Reihenfolge unverändert), das ändert aber geteilte Fachlogik.
**Warning signs:** `CONFLICT` bei `setDoneColumn`, `exportSnapshot`-Import mit mehreren Erledigt-Spalten.

### Pitfall 2: `meta.clear()` löscht Infrastruktur-Zeilen
**What goes wrong:** `#resetStores` (`clearAll`, `replaceAll`) ruft `s.meta.clear()`; ein naives `delete from meta` entfernt auch `schema_origin`. Außerdem würde `exportSnapshot` (`s.meta.getAll()`) `schema_origin` in die Exportdaten mischen `[VERIFIED: Spike, schema_origin fehlte nach clearAll]`.
**How to avoid:** Die Engine behandelt eine kleine Menge reservierter Schlüssel (`schema_origin`) als unsichtbar: `get` → `undefined`, `getAll`/`clear` schließen sie aus (`where key <> 'schema_origin'`), `put`/`delete` darauf werfen. Test: nach `clearAll` existiert die Zeile noch.

### Pitfall 3: `current_setting('join.by', true)` liefert `''` statt NULL
Nach dem ersten `set_config(..., true)` auf einer Pool-Verbindung gibt `current_setting` in späteren Transaktionen **leeren String** zurück, nicht NULL `[VERIFIED: Spike]`. Im Trigger `nullif(current_setting('join.by', true), '')` verwenden; `by` also auch in der Engine bei `null` als `''` setzen, damit nie ein Wert einer früheren Anfrage der Verbindung durchschlägt (der lokale Wert wird am Tx-Ende ohnehin zurückgesetzt).

### Pitfall 4: Verbindungsverbrauch und Lock-Warteschlange
Jeder wartende Schreib-Tx hält eine Pool-Verbindung. Bei `max` gleichzeitigen Schreibern warten Lesevorgänge auf eine freie Verbindung. Innerhalb von `fn` darf nie eine zweite Verbindung angefordert werden (Deadlock). `createTestDb` nutzt `dbPoolMax: 4`; 12 parallele `moveTask` liefen damit fehlerfrei `[VERIFIED: Spike]`. Optional (nicht Pflicht in Phase 9): `lock_timeout` setzen und `55P03` auf `StorageUnavailableError` abbilden `[ASSUMED]`.

### Pitfall 5: Eindeutigkeit von `(column_id, sort_key)` nicht erzwingen
Der Contract-Fall „moveTask: gleiche order-Schlüssel werden neu nummeriert“ legt per `restore` zwei Tasks mit `order: 'a0'` in dieselbe Spalte an. Ein Unique würde ihn brechen. Der Tiebreaker `id` im Index macht die Reihenfolge trotzdem deterministisch.

### Pitfall 6: Postgres-Textgrenzen weichen von IDB ab
- `\u0000` in `title`/`description`/`name` → `22021`, in `subtasks` (jsonb) → `22P05`; beide kämen ungemappt als rohe `PostgresError` heraus `[VERIFIED: Spike]`. Das Repository lehnt NUL nicht ab (`str()` in `schema.js`). Abbildung: ganze SQLSTATE-Klasse `22` (Data Exception) auf `ValidationError([{ field: '_', code: 'invalid' }])` mit `cause`, analog zu `DataError` in `mapError` der IDB-Engine. Alternative (Frage an den Nutzer, Open Question 2): NUL in `schema.js` ablehnen, was beide Engines gleich macht.
- Einzelne Surrogate (`'a\ud800b'`) werden zu U+FFFD: nicht verlustfrei `[VERIFIED: Spike]`; Rand-Fall, dokumentieren.

### Pitfall 7: Zahlen-/Typ-Rückgaben von postgres.js 4
`bigserial`/`bigint`/`count(*)` kommen als **String** (`"5"`); in Tests `::int` casten oder `Number(...)`. `date` kommt als `Date`. `sql.json(null)` wird zu SQL-NULL. `sql.array` fehlt. Ein Fehler in einer Anfrage innerhalb von `sql.begin` bricht den Tx ab, auch wenn der Aufrufer ihn abfängt (der Fehler wird am Ende erneut geworfen); die Engine fängt DB-Fehler nie in `fn` ab.

### Pitfall 8: Fremdschlüssel und `clear()`-Reihenfolge
`#resetStores` leert in der Reihenfolge `tasks, columns, labels, contacts, attachments, meta`. Mit `tasks.column_id → columns` (kein Cascade) ist das ok (Tasks zuerst); `attachments.task_id` mit `on delete cascade` räumt Anhänge (und Blobs per Cascade) schon beim Task-Löschen mit. Die Trigger feuern auch für Kaskaden-Löschungen. `replaceAll` schreibt Eltern zuerst (columns, labels, contacts, tasks, attachments) und ist damit FK-konform.

### Pitfall 9: Lock-Konstante nicht mit dem Migrationsrunner teilen
`migrate.mjs` nutzt `pg_advisory_xact_lock(1246710094)`. Dieselbe Konstante in der Engine würde jede Migration mit jedem Schreibvorgang serialisieren (und umgekehrt). Eigene Konstante (`1246710095` im Prototyp) oder Zwei-Int-Form `(1246710094, 1)`, die einen eigenen Schlüsselraum hat `[CITED: postgresql.org/docs/current/functions-admin.html, Advisory Lock Functions]`.

## Error-Abbildung (`mapPgError`)

| Quelle | Abbildung | Status |
|--------|-----------|--------|
| `RepositoryError` (aus `fn`) | unverändert durchreichen | `[VERIFIED]` |
| `23505`, `23503`, `23P01` | `ConflictError('constraint','',{ reason: 'constraint' })` mit `cause` | `[VERIFIED: Spike]` |
| SQLSTATE-Klasse `22` (u. a. `22P02`, `22021`, `22P05`, `22001`, `22003`), `23514`, `23502` | `ValidationError([{ field: '_', code: 'invalid' }])` mit `cause` | `22P02/22021/22P05` verifiziert, Rest `[ASSUMED]` |
| `53100` (disk_full) | `QuotaError({ cause })` | `[ASSUMED]` |
| Klasse `08`, `57P01`-`57P03`, `53300`, `40001`, `40P01`; Node-Codes `ECONNREFUSED`, `ECONNRESET`, `ETIMEDOUT`, `ENOTFOUND`, `EPIPE`, `CONNECT_TIMEOUT`, `CONNECTION_CLOSED`, `CONNECTION_DESTROYED`, `CONNECTION_ENDED` | `StorageUnavailableError('unavailable', { cause })` | `ECONNREFUSED` verifiziert (`STORAGE_UNAVAILABLE` / `unavailable`), Rest `[ASSUMED]` |
| sonstige Fehler | unverändert (Programmierfehler nicht verschleiern) | — |

`cause` darf nie in HTTP-Antworten gelangen (enthält SQL-Interna; Hinweis für Phase 11).

## Fähigkeiten der Contract-Suite gegen die PgEngine

| Fähigkeit | Genutzt in cases.mjs? | PgEngine | Flag nötig? |
|-----------|----------------------|----------|-------------|
| `engine.close()` | nur indirekt über `repo.close()`; Wirkung kommt vom `#closed`-Flag des Repositories | No-op | Nein |
| `channel` (BroadcastChannel) | Nein (`create()` ohne Kanal) | `null` | Nein |
| `Blob` (Eingabe/Ausgabe) | Ja (Roundtrip, Delete-Snapshot) | Node-`Blob`, `bytea` ⇄ `Buffer` | Nein |
| handgebaute Snapshots an `restoreDeleted` | Ja (aus `delete` gewonnen, kein Handbau) | Records unverändert round-trippen | Nein |
| `replaceAll`/`clearAll` | Nein (nur in Unit-Tests/E2E) | unterstützt, siehe Zusatztests | Nein |
| Feld `remote`/Ereignisse | Ja, kommen aus dem Repository | unabhängig von der Engine | Nein |

**Ergebnis: keine Fähigkeits-Flags erforderlich, `cases.mjs` bleibt byte-identisch.** Fall-Namen sind die Test-Titel; der Runner iteriert `for (const c of cases)`.

## Code Examples

### Contract-Runner (Muster, gleiche Adapter wie `repository-memory.test.mjs`)
```js
// server/test/contract-pg.test.mjs
import { describe, test, before, after } from 'node:test';
import nodeAssert from 'node:assert/strict';
import { cases } from '../../test/contract/cases.mjs';
import { Repository } from '../../src/data/repository.js';
import { PgEngine } from '../db/pg-engine.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';

const assert = { equal: nodeAssert.equal, deepEqual: nodeAssert.deepEqual, ok: nodeAssert.ok,
  rejectsCode: (fn, code) => nodeAssert.rejects(fn, (e) => e?.code === code) };

describe('Contract-Suite: Repository + PgEngine', { skip: await dbSkipReason() }, () => {
  let db;
  before(async () => { db = await createTestDb(); });
  after(async () => { await db?.drop(); });
  for (const c of cases) {
    test(c.name, async () => {
      await db.sql`truncate columns, labels, contacts, tasks, attachments, attachment_blobs, change_log restart identity`;
      await db.sql`delete from meta where key <> 'schema_origin'`;
      await c.run({ create: async () => new Repository(new PgEngine(db.sql, { by: 'contract' })), assert });
    });
  }
});
```
`truncate` mit allen Tabellen in einer Anweisung braucht kein `cascade` `[VERIFIED: Spike]`. Der Reset gehört in einen Helfer `helpers/pg-repo.mjs`, den auch die anderen DB-Tests nutzen.

### Parallelität (SC2)
```js
// Zwei Updates, gleiche Version
const results = await Promise.allSettled([
  repoA.tasks.update(t.id, { title: 'x', version: 1 }),
  repoB.tasks.update(t.id, { title: 'y', version: 1 }),
]);
// genau 1 fulfilled (version 2), 1 rejected mit code 'CONFLICT' und currentVersion 2   [VERIFIED: Spike]

// N parallele moveTask in dieselbe Spalte hinter dieselbe Karte
await Promise.all(tasks.map((x, i) => mk(`m${i}`).moveTask(x.id, { columnId: c2.id, afterId: first.id })));
// Prüfen: alle IDs genau einmal, sort_key paarweise verschieden und streng aufsteigend,
// UND Endreihenfolge == Umkehrung der change_log-Reihenfolge der 'u'-Zeilen   [VERIFIED: Spike, n = 12]
```
Hinweis: Die *Reihenfolge der Lock-Vergabe* ist nicht die Aufrufreihenfolge von `Promise.all` (im Spike lief `m1` vor `m0`). „Deterministisch“ heißt daher: die Endreihenfolge ist eine eindeutige Funktion der Commit-Reihenfolge, nachweisbar per Replay der Verschiebungen in `change_log.seq`-Reihenfolge (oder per Umkehrung bei gleichem `afterId`). Nicht gegen die Aufrufreihenfolge assertieren.

### change_log lesen (Tests)
```js
const rows = await sql`select seq::int as seq, entity, id, op, by from change_log order by seq`;
// seq kommt sonst als String; op: 'i' | 'u' | 'd'; by = Instanz-ID oder null
```
Beobachtetes Verhalten `[VERIFIED: Spike]`: `INSERT ... ON CONFLICT DO UPDATE` loggt `i` bei Neuanlage und `u` beim Update (kein Doppel); `delete contact` mit einer Task-Kaskade loggt `tasks u` und `contacts d` mit `by` der Instanz; ein Tx, der nach einem `put` wirft, hinterlässt weder Zeile noch Protokolleintrag (Delta 0).

### DOM-Freiheit (SC4) per Trap-Globals
```js
// test/unit/data-dom-free.test.mjs: Kindprozess (spawnSync, process.execPath, --input-type=module)
const TRAP = ['window','self','document','location','history','indexedDB','IDBKeyRange','localStorage','sessionStorage','BroadcastChannel','HTMLElement','Element','navigator'];
for (const k of TRAP) Object.defineProperty(globalThis, k, { configurable: true, get() { throw new Error(`DOM-Zugriff beim Import: ${k}`); } });
for (const f of readdirSync(dataDir).filter((n) => n.endsWith('.js'))) await import(pathToFileURL(join(dataDir, f)).href);
// danach createMemoryRepository() und eine Anlage ausführen (Smoke)
```
`[VERIFIED: Spike]`: Alle zwölf Module in `src/data/` (inklusive `idb-engine.js`, `storage.js`, `index.js`) importieren fehlerfrei mit gefangenen Globals; `idb-engine.js` und `storage.js` greifen nur zur Laufzeit auf `indexedDB`/`navigator` zu. Es sind daher **keine Ausnahmen** nötig. Zusätzlich statisch absichern: dasselbe Muster für neue Dateien erzwingt, dass der Test alle `*.js` im Verzeichnis liest (nicht eine feste Liste). Node besitzt selbst `BroadcastChannel`/`localStorage`/`navigator` als Globals, deshalb ist der Trap (nicht `typeof`) der richtige Nachweis.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `sql.array(arr, type)` | Array direkt übergeben | postgres.js v4 | Vorgänger-Beispiele aus dem Netz schlagen mit `ARRAY_REMOVED` fehl |
| `date` → String | `date` → JS-`Date` | postgres.js Default (v4: Temporal-fähig) | `to_char`/`::text` nutzen |
| Partieller Unique-Index für Singletons | Deferrable Exclusion-Constraint | PostgreSQL seit 9.0 | Erlaubt Zwischenzustände im Tx |

**Deprecated/outdated:** `lc_collate` ist in PostgreSQL 18 kein GUC mehr (`SHOW lc_collate` schlägt fehl); beim Prüfen der Collation `pg_database`/`pg_collation` nutzen, falls nötig. Für die Phase irrelevant, weil `sort_key` explizit `COLLATE "C"` trägt.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | SQLSTATE `53100` → `QuotaError`; Klassen `08`/`57P`/`53300`/`40001`/`40P01` → `StorageUnavailable`; Klasse `22` außer den getesteten Codes → `ValidationError` | Error-Abbildung | Falsche Statuscodes in Phase 11 (rein kosmetisch bis dahin); per Unit-Test mit gefälschten Fehlerobjekten absichern |
| A2 | `lock_timeout` plus `55P03` → `StorageUnavailable` ist ein sinnvoller, optionaler Schutz gegen Lock-Stau | Pitfall 4 | Keiner in Phase 9 (nur Härtung) |
| A3 | Der Tausch „partieller Index“ gegen deferrable Exclusion wird akzeptiert | Pitfall 1 | Plan muss den Fallback (`setDoneColumn` umbauen) wählen |
| A4 | Default-Collation der Container-DB ist nicht `C`, daher ist `COLLATE "C"` auf `sort_key` zwingend (laut PITFALLS.md); nicht gegen Default-Collation empirisch widerlegt | Schema | Keiner, die Spalte trägt `COLLATE "C"` ohnehin |

## Open Questions (RESOLVED)

1. **Deferrable Exclusion statt partiellem Unique-Index (Abweichung vom CONTEXT-Wortlaut)**
   - Was wir wissen: Der partielle Index bricht `setDoneColumn` in einer Richtung (verifiziert); die Exclusion löst es ohne Änderung der geteilten Fachlogik (verifiziert).
   - Unklar: ob die Abweichung vom Wortlaut akzeptiert wird.
   - Empfehlung: Exclusion umsetzen, Grund im SUMMARY/MORNING-CHECKS festhalten. Zusatztest „setDoneColumn beide Richtungen“ ist Pflicht.

2. **NUL-Zeichen (`\u0000`) in Texten**
   - Was wir wissen: IDB speichert sie, Postgres lehnt sie ab (`22021`/`22P05`).
   - Unklar: Soll `schema.js` NUL generell ablehnen (beide Engines gleich) oder nur die Engine mappen?
   - Empfehlung: In Phase 9 nur die Engine-Abbildung (Klasse 22 → `VALIDATION`); das Ablehnen in `schema.js` als Folgeänderung vormerken, weil es das gemeinsame Frontend-Verhalten berührt.

3. **`attachments.list` lädt Bytes mit**
   - `getAllByIndex('byTask')` liefert vollständige Records inklusive Blob (IDB-Parität, Contract-Fall prüft `got.blob` nur über `get`). Für die Routen in Phase 11 (Metadaten-Listen) ist ein bytes-freier Weg später über eine Engine-Erweiterung oder eine Route-spezifische Abfrage nötig. In Phase 9 nicht ändern.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Docker / `join-db-test-1` | DB-Tests (Contract, Parallelität, change_log) | ✓ | healthy, 127.0.0.1:55433 | Tests werden sauber übersprungen; `REQUIRE_DB=1`/`test:server:full` erzwingt sie |
| PostgreSQL | alle DB-Tests | ✓ | 18.7 | — |
| Node | Tests, Engine | ✓ | 26.1.0 | — |
| `server/node_modules` (postgres 4.3.0) | Engine | ✓ | 4.3.0 | `npm --prefix server ci` |

**Missing dependencies with no fallback:** keine.
**Missing dependencies with fallback:** keine; der Dev-Container (55432) ist nie Testziel (Port-Schutz in `test-db.mjs`).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` + `node:assert/strict` (Node 26.1.0) |
| Config file | keine; Server: `server/package.json` Skript `test`, Wrapper `tools/run-server-tests.mjs` |
| Quick run command | `npm run test:server` (DB-Tests springen ohne Postgres mit Banner) |
| Full suite command | `npm run db:test:up && npm run test:server:full` (erzwingt DB), danach `npm run test:unit`, `npm run deps`, `npm run lint` |

### Phase Requirements → Test Map
| Req / Kriterium | Behavior | Test Type | Automated Command | File Exists? |
|-----------------|----------|-----------|-------------------|-------------|
| SRV-04 / SC1 | Alle Fälle aus `cases.mjs` grün gegen `Repository + PgEngine` (Kaskaden, Delete-Snapshot, Ereignisse) | integration (DB) | `cd server && node --test test/contract-pg.test.mjs` | ❌ Wave 0 |
| SRV-04 / SC1 | Zusatzfälle außerhalb der Suite: `setDoneColumn` beide Richtungen, WR-04-Fälle aus `repository-memory.test.mjs`, `replaceAll`/`clearAll`/`exportSnapshot`, `schema_origin` überlebt, Rollback ohne Rest, Fehlerabbildung (DB weg, NUL, Constraint) | integration (DB) | `cd server && node --test test/pg-engine.db.test.mjs` | ❌ Wave 0 |
| SRV-04 / SC1 | Row↔Record-Round-Trip aller Entitäten (inkl. `dueDate`, Arrays, `subtasks`, ms-Zeitstempel) | unit + DB | `cd server && node --test test/mappers.test.mjs test/pg-engine.db.test.mjs` | ❌ Wave 0 |
| SRV-04 / SC2 | Zwei Updates gleiche Version: 1 Sieger, 1 `CONFLICT` mit `currentVersion`; `Promise.all`-Moves: eindeutige, streng aufsteigende `sort_key`, Replay in `seq`-Reihenfolge = Endzustand | integration (DB) | `cd server && node --test test/pg-concurrency.db.test.mjs` | ❌ Wave 0 |
| SRV-04 / SC3 | Jede Änderung (create/update/delete, Move-Renummerierung, Kaskaden) im `change_log`: `op` i/u/d, `seq` aufsteigend ohne Lücke-Annahme, `by` = übergebene Instanz, `null` ohne `by`; Rollback schreibt nichts | integration (DB) | `cd server && node --test test/change-log.db.test.mjs` | ❌ Wave 0 |
| SRV-04 / SC3 | Migration `0002`: idempotent, `schema_origin` bleibt, Trigger vorhanden, `0001` unverändert | integration (DB) | `cd server && node --test test/migrate.db.test.mjs test/test-db.test.mjs` | ✅ (erweitern) |
| SRV-04 / SC4 | Alle Module unter `src/data/` importieren mit gefangenen DOM-Globals; Smoke mit Memory-Repository | unit (ohne DB) | `node --test test/unit/data-dom-free.test.mjs` | ❌ Wave 0 |
| SRV-04 / Gate | Server-Importe nur Allowlist; `src/data` abhängigkeitsfrei | static | `npm run deps` | ✅ |

### Sampling Rate
- **Per task commit:** `npm run test:server` plus die jeweils betroffene Testdatei, `npm run lint`
- **Per wave merge:** `npm run test:fast` (lint, contrast, deps, unit, server) mit laufender `db-test`
- **Phase gate:** `npm run db:test:up && npm run test:server:full` ohne Skips, dazu `npm run test:unit` und `npm run deps`, bevor `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `server/test/helpers/pg-repo.mjs` (DB, `reset()`, `create()`, Assert-Adapter)
- [ ] `server/test/contract-pg.test.mjs`, `pg-engine.db.test.mjs`, `pg-concurrency.db.test.mjs`, `change-log.db.test.mjs`
- [ ] `server/test/mappers.test.mjs`, `pg-errors.test.mjs` (ohne DB, gefälschte Fehlerobjekte)
- [ ] `test/unit/data-dom-free.test.mjs`
- [ ] Bestehende `migrate.db.test.mjs`/`test-db.test.mjs`: Erwartungen auf `schema_origin` bleiben gültig; ggf. Test für „`0002` angewandt, Tabellen vorhanden“ ergänzen
- Framework-Install: keiner nötig

Hinweis zur Ausführung: `node --test` startet Testdateien parallel in eigenen Prozessen; jede Datei legt über `createTestDb()` eine eigene Datenbank an, daher keine Kollision. Innerhalb einer Datei laufen die Tests seriell (kein `concurrency`-Flag setzen), weil der Reset per `TRUNCATE` globalen Zustand der Datei-DB betrifft.

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | nein (Phase 10) | — |
| V3 Session Management | nein (Phase 10) | — |
| V4 Access Control | nein in dieser Phase (Routen folgen); Engine hat keine Nutzerrechte | — |
| V5 Input Validation | ja | Validierung ausschließlich im Repository (`normalizeCreate`/`normalizePatch`); Engine: nur parametrisierte Abfragen, Klasse-22-Fehler → `VALIDATION` |
| V6 Cryptography | nein | — |
| V8 Data Protection / Logging | ja | `change_log` ohne Inhalte; `cause` nie an Clients; `by` begrenzt (64 Zeichen) |

### Known Threat Patterns for postgres.js + Postgres

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| SQL-Injection | Tampering | Ausschließlich Tagged Templates mit Parametern; Tabellennamen nur aus fester Zuordnung über `tx(table)` (Identifier-Escaping), nie aus Eingaben; `tx.unsafe` bleibt auf Migrationsdateien beschränkt |
| Lost Update / Race | Tampering | Version (If-Match) im Repository plus globaler Advisory-Lock |
| Lock-Stau/Pool-Erschöpfung (DoS) | Denial of Service | Pool-Grenze, kurze Transaktionen, optional `lock_timeout` (Pitfall 4); Rate-Limits in späteren Phasen |
| Manipuliertes `by` (Instanz-ID) | Spoofing/Tampering | Länge begrenzen, nur als Text speichern; es ist keine Autorisierung, nur Echo-Filter-Information |
| Fehlerleck (SQL-Text in Antworten) | Information Disclosure | Fehler in `mapPgError` auf Repository-Fehler mappen, `cause` nur serverseitig loggen |
| Speicher-Erschöpfung durch Blobs | Denial of Service | Größenlimit im Repository (`LIMITS.attachmentBytes`); Upload-Limits in Phase 11 |

## Sources

### Primary (HIGH confidence)
- Echter Code im Repo: `src/data/repository.js`, `schema.js`, `memory-engine.js`, `idb-engine.js`, `errors.js`, `index.js`, `storage.js`; `test/contract/cases.mjs`, `assert.mjs`, `browser-runner.mjs`; `test/unit/repository-memory.test.mjs`; `server/db/migrate.mjs`, `pool.mjs`; `server/migrations/0001_init.sql`; `server/test/helpers/test-db.mjs`; `tools/run-server-tests.mjs`, `tools/check-deps.mjs`; `docker-compose.yml`
- postgres.js 4.3.0 Quelltext in `server/node_modules/postgres/src` (`index.js`: `begin(mode, fn)`, `sql.array` entfernt; `types.js`: `date`/`bytea`/`json`-Parser)
- Empirische Spikes gegen `db-test` (PostgreSQL 18.7): 42/42 Contract-Fälle, `setDoneColumn` beide Richtungen mit Index vs. Exclusion, parallele Updates und Moves, change_log inkl. Kaskade, Rollback, NUL/Surrogate, DB-weg-Fehler, `runMigrations` mit der echten `0002`

### Secondary (MEDIUM confidence)
- `.planning/research/ARCHITECTURE.md` (PgEngine, DB-Schema, change_log, Contract-Suite) und `PITFALLS.md` (Collation, Move-Atomizität)
- PostgreSQL-Dokumentation zu Advisory Locks und Exclusion-Constraints (Fachwissen, durch Spike bestätigt)

### Tertiary (LOW confidence)
- SQLSTATE-Zuordnung für nicht getestete Codes (A1)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, keine neuen Pakete, Treiberverhalten gelesen und getestet
- Architecture: HIGH, Prototyp erfüllt die komplette Suite
- Pitfalls: HIGH für 1 bis 3, 5 bis 9 (verifiziert); MEDIUM für Lock-Stau-Härtung

**Research date:** 2026-12-25
**Valid until:** 30 Tage (stabiler Stack; bei Änderung von `postgres` oder `cases.mjs` neu prüfen)
