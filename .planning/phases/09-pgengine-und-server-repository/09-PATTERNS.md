# Phase 9: PgEngine und Server-Repository - Pattern Map

**Mapped:** 2026-12-25
**Files analyzed:** 14 (neu) + 2 (erweitert)
**Analogs found:** 14 / 14 (teils Rollen-Match)

## File Classification

| Neue/geänderte Datei | Rolle | Datenfluss | Nächster Analog | Match |
|---|---|---|---|---|
| `server/migrations/0002_entities.sql` | migration | batch (DDL) | `server/migrations/0001_init.sql` + Referenz-SQL in 09-RESEARCH.md | role-match |
| `server/db/pg-engine.mjs` | service (Engine) | CRUD, Transaktion | `src/data/memory-engine.js` | exact (gleiche Schnittstelle) |
| `server/db/mappers.mjs` | utility | transform | `src/data/schema.js` (Felder), `memory-engine.js` (`indexKey`) | partial |
| `server/test/helpers/pg-repo.mjs` | test-helper | CRUD | `server/test/helpers/test-db.mjs` | role-match |
| `server/test/contract-pg.test.mjs` | test | request-response | `test/unit/repository-memory.test.mjs` (Z. 1-29) | exact |
| `server/test/pg-engine.db.test.mjs` | test | CRUD | `server/test/migrate.db.test.mjs` | role-match |
| `server/test/pg-concurrency.db.test.mjs` | test | event-driven | `server/test/migrate.db.test.mjs` | role-match |
| `server/test/change-log.db.test.mjs` | test | event-driven | `server/test/migrate.db.test.mjs` | role-match |
| `server/test/mappers.test.mjs`, `pg-errors.test.mjs` | test (ohne DB) | transform | `server/test/migrate-files.test.mjs` | role-match |
| `test/unit/data-dom-free.test.mjs` | test | file-I/O | `test/unit/repository-memory.test.mjs` | partial |
| `server/test/migrate.db.test.mjs`, `test-db.test.mjs` (erweitern) | test | batch | sie selbst | exact |

## Pattern Assignments

### `server/db/pg-engine.mjs` (Engine, CRUD/Transaktion)

**Analog:** `src/data/memory-engine.js`. Die PgEngine muss dieselbe Schnittstelle liefern: `tx(storeNames, mode, fn)`, `close()`, und pro Store `get/put/delete/clear/getAll/getAllByIndex`.

**Store-Fabrik und Proxy-Fehler** (memory-engine.js Z. 49-103). Kopieren: Fehlertexte exakt beibehalten (`unknown store`, `readonly transaction`, `unknown index`, `store X not in transaction`).
```js
const writable = mode === 'readwrite';
for (const name of storeNames) {
  const def = defs[name];
  if (!def) throw new Error(`unknown store ${name}`);
  stores[name] = {
    async put(record) { if (!writable) throw new Error('readonly transaction'); ... },
    async getAllByIndex(indexName, eq) {
      const idx = def.indexes.find((i) => i.name === indexName);
      if (!idx) throw new Error(`unknown index ${indexName}`);
      ...
  };
}
return new Proxy(stores, {
  get(target, prop) {
    if (typeof prop === 'string' && !(prop in target)) throw new Error(`store ${prop} not in transaction`);
    return Reflect.get(target, prop);
  },
});
```

**tx-Gerüst** (memory-engine.js Z. 125-137, dort Queue + Klon-Rollback; in PG ersetzt durch `sql.begin` + Advisory-Lock). Zielform laut RESEARCH:
```js
const WRITE_LOCK = 1246710095n;   // nicht 1246710094 (migrate.mjs Z. 53)
const run = async (tx) => {
  if (write) {
    await tx`select pg_advisory_xact_lock(${WRITE_LOCK}::bigint)`;
    await tx`select set_config('join.by', ${this.#by ?? ''}, true)`;
  }
  return fn(makeStores(tx, storeNames, write));
};
try { return await (write ? this.#sql.begin(run) : this.#sql.begin('isolation level repeatable read read only', run)); }
catch (e) { throw mapPgError(e); }
```

**Sortierung:** `getAll` = `order by id`; `byOrder` = `order by sort_key, id`; `byColumn` = `column_id, sort_key, id`; `byTask` = `task_id, id` (entspricht `compareKeys(...) || byPk` in memory-engine.js Z. 91). Index-Namen kommen aus `STORE_DEFS` (schema.js Z. 31-38).

**Fehlerabbildung:** Klassen aus `src/data/errors.js` (`RepositoryError` Z. 12, `ConflictError` Z. 34, `ValidationError` Z. 49 mit `fields`, `QuotaError` Z. 59, `StorageUnavailableError` Z. 64). `RepositoryError` aus `fn` unverändert durchreichen. Tabelle siehe RESEARCH "Error-Abbildung". Tabellennamen nur aus fester Zuordnung (`tx(table)`), nie `tx.unsafe`.

**Pflicht-Abweichungen von memory-engine:** `meta` blendet `schema_origin` aus (get/getAll/clear/put/delete); `clear()` per `delete from`, nie `TRUNCATE`; `date` via `to_char(due_date,'YYYY-MM-DD')`; `meta.value` per `${JSON.stringify(v ?? null)}::jsonb`; Arrays direkt, kein `sql.array`; `close()` ist No-op.

---

### `server/migrations/0002_entities.sql` (Migration)

**Analog:** `server/migrations/0001_init.sql` (Kommentar-Kopf `-- 0002: ...`, reine DDL, LF-only). Der Runner führt die Datei per `tx.unsafe(file.text)` in einer Transaktion aus (migrate.mjs Z. 104), Mehrfach-Statements und `$$`-Funktionen sind ok. Dateiname muss `/^(\d{4})_[a-z0-9_]+\.sql$/` erfüllen und lückenlos sein (migrate.mjs Z. 6, 39). Nie nachträglich ändern (Checksumme, Z. 18).
Vorlage: das komplette SQL in 09-RESEARCH.md ("Referenz: 0002_entities.sql"). Wichtig: `columns_one_done` als `exclude ... deferrable initially deferred` (Abweichung von CONTEXT, Pitfall 1), `sort_key text collate "C"`, `nullif(current_setting('join.by', true), '')` im Trigger, kein Unique auf `(column_id, sort_key)`, kein Trigger auf `attachment_blobs`/`meta`.

---

### `server/test/contract-pg.test.mjs` (Test, Contract-Runner)

**Analog:** `test/unit/repository-memory.test.mjs` Z. 1-29 (Assert-Adapter und Fall-Schleife) kombiniert mit `describe(..., { skip })` aus `migrate.db.test.mjs` Z. 8-13.

**Assert-Adapter** (repository-memory.test.mjs Z. 6-11):
```js
const assert = {
  equal: nodeAssert.equal,
  deepEqual: nodeAssert.deepEqual,
  ok: nodeAssert.ok,
  rejectsCode: (fn, code) => nodeAssert.rejects(fn, (e) => e?.code === code),
};
for (const c of cases) { test(..., async () => { await c.run({ create, assert }); }); }
```

**DB-Skip/Setup** (migrate.db.test.mjs Z. 9-21):
```js
const skip = await dbSkipReason();
describe('...', { skip }, () => {
  let db;
  beforeEach(async () => { db = await createTestDb(...); });
  afterEach(async () => { await db.drop(); });
```
Für den Contract-Runner reicht `before/after` mit einer DB pro Datei plus Reset je Fall (RESEARCH Z. 375-386: `truncate columns, labels, contacts, tasks, attachments, attachment_blobs, change_log restart identity`, `delete from meta where key <> 'schema_origin'`). Instanzen pro Fall nach dem Fall mit `r.close()` schließen (repository-memory.test.mjs Z. 24-26).

---

### `server/test/helpers/pg-repo.mjs` (Helfer)

**Analog:** `server/test/helpers/test-db.mjs`. `createTestDb()` liefert `{ sql, url, name, drop }` (Z. 81-111, Pool max 4, Migrationen laufen automatisch). Der Helfer kapselt `reset()`, `create({by})` (`new Repository(new PgEngine(db.sql, { by }), { now, uuid })`) und den Assert-Adapter. `dbSkipReason()` (Z. 30-36) und `REQUIRE_DB=1` wiederverwenden, keine eigene Erreichbarkeitsprüfung.

---

### `server/test/pg-engine.db.test.mjs`, `pg-concurrency.db.test.mjs`, `change-log.db.test.mjs`

**Analog:** `server/test/migrate.db.test.mjs` (describe mit `{ skip }`, `createTestDb`, `db.drop()` im `afterEach`/`after`). Innerhalb einer Datei seriell, keine Concurrency-Flags; `node --test` trennt Dateien per Prozess, jede Datei hat eigene DB.
Abfragen mit Cast: `select seq::int as seq, entity, id, op, by from change_log order by seq` (bigint kommt als String). Parallelität: `Promise.allSettled` bzw. `Promise.all` mit je eigener `PgEngine`-Instanz, nicht gegen Aufrufreihenfolge asserten. Muster in RESEARCH Z. 391-404.

---

### `server/test/mappers.test.mjs`, `pg-errors.test.mjs` (ohne DB)

**Analog:** `server/test/migrate-files.test.mjs` (reiner `node:test` + `node:assert/strict`, kein DB-Skip). `mappers.mjs` bleibt rein (Row ⇄ Record, Felder in fester Reihenfolge, keine Zusatzfelder, weil das Repository `unknown_field` prüft). Fehlerabbildung mit gefälschten Objekten `{ code: '23505' }` usw.

---

### `test/unit/data-dom-free.test.mjs` (Unit)

**Analog:** `test/unit/repository-memory.test.mjs` (Importe `node:test`, `../../src/data/index.js`, `createMemoryRepository()` als Smoke). Kernmuster: Kindprozess per `spawnSync(process.execPath, ['--input-type=module', ...])` mit Trap-Globals (RESEARCH Z. 415-419), alle `*.js` in `src/data` per `readdirSync` laden (keine feste Liste), keine Ausnahmen nötig.

## Shared Patterns

### Importgrenzen
**Quelle:** `tools/check-deps.mjs`. Server importiert nur `postgres`, `hono`, `@hono/node-server`, `node:*` und relative `../../src/data/*.js`. `src/data` bleibt abhängigkeitsfrei. Mit `npm run deps` prüfen.

### DB-Test-Skip und Pflichtmodus
**Quelle:** `server/test/helpers/test-db.mjs` Z. 29-36. `describe(name, { skip: await dbSkipReason() }, ...)` in jeder DB-Testdatei.

### Pool statt eigener Verbindung
**Quelle:** `server/db/pool.mjs`. Die Engine bekommt `sql` von außen, ruft nie `sql.end()` und nutzt innerhalb von `fn` nur `tx`.

### Advisory-Lock als Konstante
**Quelle:** `server/db/migrate.mjs` Z. 53 und 63 (`pg_advisory_xact_lock(${LOCK_KEY})`). Gleiches Muster, aber eigene Konstante (`1246710095`).

### Header-Konventionen
`// @ts-check` und deutsche JSDoc/Kommentare in `src/data/*.js`; Serverdateien `.mjs` ohne ts-check (wie `migrate.mjs`), Fehlertexte und Kommentare deutsch.

## No Analog Found

| Datei | Rolle | Datenfluss | Grund |
|---|---|---|---|
| Trigger `log_change()` / `change_log` in 0002 | DB-Funktion | event-driven | Kein bestehendes plpgsql im Repo; RESEARCH-Referenz-SQL verwenden |
| `mapPgError` | utility | transform | Keine bestehende SQLSTATE-Abbildung; Tabelle in RESEARCH verwenden (IDB-Pendant `mapError` in `src/data/idb-engine.js`, nicht gelesen) |

## Metadata

**Analog-Suchbereich:** `src/data/`, `server/db/`, `server/test/`, `server/migrations/`, `test/unit/`
**Gelesene Dateien:** memory-engine.js, migrate.mjs, pool.mjs, test-db.mjs, 0001_init.sql, repository-memory.test.mjs, migrate.db.test.mjs (Kopf), errors.js und schema.js (Ausschnitte)
**Extraktionsdatum:** 2026-12-25
