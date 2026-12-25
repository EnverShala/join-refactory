---
phase: 09-pgengine-und-server-repository
reviewed: 2026-12-25T12:00:00Z
depth: standard
files_reviewed: 13
files_reviewed_list:
  - server/db/mappers.mjs
  - server/db/pg-engine.mjs
  - server/db/pg-errors.mjs
  - server/migrations/0002_entities.sql
  - server/test/change-log.db.test.mjs
  - server/test/contract-pg.test.mjs
  - server/test/helpers/pg-repo.mjs
  - server/test/mappers.test.mjs
  - server/test/migrate.db.test.mjs
  - server/test/pg-concurrency.db.test.mjs
  - server/test/pg-engine.db.test.mjs
  - server/test/pg-errors.test.mjs
  - test/unit/data-dom-free.test.mjs
findings:
  critical: 1
  warning: 6
  info: 9
  total: 16
status: issues_found
---

# Phase 9: Code-Review-Bericht

**Geprüft:** 2026-12-25
**Tiefe:** standard
**Dateien:** 13
**Status:** issues_found

## Zusammenfassung

Geprüft wurden PgEngine, Mapper, Fehlerabbildung, Migration 0002 und die zugehörigen Tests. Als Referenz dienten `src/data/memory-engine.js`, `src/data/idb-engine.js`, `src/data/repository.js` und `src/data/schema.js`. Die Grundarchitektur ist schlüssig: Schreibvorgänge werden per Advisory-Lock serialisiert, Lesevorgänge laufen unter REPEATABLE READ, Identifier kommen aus einer festen Zuordnung, und das change_log wird per Trigger geschrieben. SQL-Injection ist nicht möglich, weil alle Werte parametrisiert sind.

An mehreren Stellen weicht die Engine aber vom Engine-Vertrag ab, den MemoryEngine und IdbEngine einhalten:
- `get(undefined)` liefert einen beliebigen fremden Datensatz.
- Nicht-UUID-Schlüssel lösen einen Fehler aus und brechen die Transaktion ab.
- `meta` wird nach Locale statt nach Code-Units sortiert.
- Lone Surrogates werden je nach Spalte still ersetzt oder abgelehnt.

Dazu kommen Betriebsrisiken für Phase 11:
- Der Write-Lock hat kein Timeout, ein hängender Schreiber blockiert alle anderen unbegrenzt.
- Nicht abgebildete Postgres- und Treiberfehler gelangen roh, also mit SQL-Interna, nach oben.

## Critical Issues

### CR-01: `get(undefined)` liefert den ersten Datensatz des Stores statt `undefined`

**Datei:** `server/db/pg-engine.mjs:30,35,46,56,64,70,111-114`
**Problem:** `select()` erkennt einen Primärschlüssel-Zugriff an `q.id !== undefined`. Ruft man `stores.x.get(undefined)` auf, ist `hasId` false, und der Zweig fällt auf die Variante „alle Zeilen“ (`order by id` bzw. `order by key`) durch. `get()` gibt dann `fromRow(name, rows[0])` zurück, also einen beliebigen fremden Datensatz. Zum Vergleich: MemoryEngine liefert `undefined` (`map.get(undefined)`), IdbEngine wirft `DataError`.

Über das Repository ist das heute schon erreichbar. `repo.meta.get(undefined)` (`src/data/repository.js:110`) prüft den Schlüssel nicht und liefert in PgEngine den Wert des alphabetisch ersten meta-Schlüssels, z. B. `demoSeeded: true`. Jeder künftige Server-Pfad aus Phase 11, der einen fehlenden Parameter an `get` weiterreicht, bekommt still einen falschen Datensatz statt 404. Ähnlich, aber mit anderem Fehlerbild: `delete(undefined)` wirft den rohen postgres.js-Fehler `UNDEFINED_VALUE`.
**Fix:** Den Primärschlüssel-Zugriff nicht über `undefined` ableiten, sondern explizit trennen. Ungültige Schlüssel vor der Abfrage abfangen:
```js
// in makeStores
async get(key) {
  if (key === undefined || key === null) return undefined; // Parität zu MemoryEngine
  const rows = await select(tx, name, { byId: true, id: key });
  return rows.length === 0 ? undefined : fromRow(name, rows[0]);
},
async delete(key) {
  if (!writable) throw new Error('readonly transaction');
  if (key === undefined || key === null) return;
  ...
}
// in select
const hasId = q.byId === true;
```
Dazu kommt ein Paritätstest für `get(undefined)` und `repo.meta.get(undefined)`.

## Warnings

### WR-01: Write-Lock ohne Timeout: ein hängender Schreiber blockiert alle Schreibvorgänge und leert den Pool

**Datei:** `server/db/pg-engine.mjs:185-189` (in Verbindung mit `server/db/pool.mjs`)
**Problem:** `pg_advisory_xact_lock(WRITE_LOCK)` wartet unbegrenzt. Es sind weder `lock_timeout` noch `statement_timeout` noch `idle_in_transaction_session_timeout` gesetzt. Hält eine Transaktion den Lock lange, etwa weil `fn` auf `record.blob.arrayBuffer()` eines gestreamten Request-Bodys wartet (Phase 11) oder weil der Client hängt, dann bleiben alle weiteren Schreiber stehen. Jeder davon belegt dabei eine Pool-Verbindung. Ab `max` wartenden Schreibern bekommen auch Lese-Transaktionen keine Verbindung mehr, und die ganze App steht. Wird später ein Timeout ergänzt, landen `55P03` (lock_not_available) und `57014` (query_canceled) heute als rohe Fehler beim Aufrufer (siehe WR-02).
**Fix:** In der Schreib-Transaktion transaktionslokale Timeouts setzen und die Codes abbilden:
```js
await tx`select set_config('lock_timeout', '5s', true), set_config('statement_timeout', '15s', true)`;
await tx`select pg_advisory_xact_lock(${WRITE_LOCK}::bigint)`;
```
In `pg-errors.mjs` außerdem `'55P03'` und `'57014'` in `UNAVAILABLE` aufnehmen. Den Blob möglichst vor `begin` materialisieren, also im Repository oder Handler, damit der Lock nicht über I/O gehalten wird.

### WR-02: Nicht abgebildete Fehler gelangen roh nach oben (SQL-Interna, kein stabiler `code`)

**Datei:** `server/db/pg-errors.mjs:28-46`
**Problem:** Alles außerhalb der wenigen Listen wird unverändert durchgereicht. Dazu gehören:
- `42P01`/`42703` (Migration fehlt)
- `25P02` (Transaktion abgebrochen)
- `25006`
- `54000` (program_limit_exceeded, z. B. zu großer Wert)
- `53200` (out_of_memory)
- `57014`, `55P03`, `XX000`
- die postgres.js-Codes `UNDEFINED_VALUE` und `MAX_PARAMETERS_EXCEEDED`

Der Kommentar in Zeile 2 warnt nur vor `cause`. Das rohe Fehlerobjekt selbst enthält aber `query`, `parameters` (bei `debug`), `where`, `schema_name`, `table_name`, `constraint_name` usw. Ein generischer Error-Handler in Phase 11 kann das leicht nach außen geben. Außerdem hat der Aufrufer keinen stabilen `code`, um zu unterscheiden.
**Fix:** Alle Fehler mit Postgres-SQLSTATE (fünfstelliger `code` bzw. `e.severity` vorhanden) und alle postgres.js-Codes auf einen `RepositoryError` abbilden. Plain-JS-Programmierfehler (`TypeError`, `Error` ohne `code`) bleiben unverändert:
```js
const isPgLike = typeof code === 'string' && (/^[0-9A-Z]{5}$/.test(code) || 'severity' in e || code === code.toUpperCase());
if (code === '54000' || code === '53200') return new QuotaError({ cause: e });
if (isPgLike) return new StorageUnavailableError('unavailable', { cause: e });
```
Dazu ein Test, der `42P01` und `UNDEFINED_VALUE` auf `STORAGE_UNAVAILABLE` (oder bewusst `VALIDATION`) festlegt. Der Test in `pg-errors.test.mjs:53-54` schreibt das heutige Durchreichen fest und muss angepasst werden.

### WR-03: Schlüssel mit falschem Typ verhalten sich anders als in Memory/IDB und brechen die Transaktion ab

**Datei:** `server/db/pg-engine.mjs:35,38,46,49,56,70,128`
**Problem:** Primär- und Index-Schlüssel werden direkt gegen `uuid`-Spalten verglichen. Das hat zwei Folgen:
1. Ein Nicht-UUID-String (`get('x')`, `getAllByIndex('byColumn', 'x')`, `delete('x')`) erzeugt `22P02` → `VALIDATION`. MemoryEngine liefert hier `undefined` bzw. `[]`. Postgres markiert die Transaktion danach als abgebrochen, und postgres.js wirft den Fehler auch dann, wenn `fn` ihn abfängt (`uncaughtError`). Damit hängt jede Folgeabfrage. Code, der im Memory-Modell „nicht gefunden“ erwartet und weitermacht, scheitert hier komplett.
2. `uuid`-Gleichheit ignoriert die Groß-/Kleinschreibung. `get('AAAAAAAA-…')` findet einen Datensatz mit kleingeschriebener ID, Memory/IDB dagegen nicht. Der zurückgegebene `id` unterscheidet sich dann vom angefragten Schlüssel.

Heute fängt das Repository beides per `assertId`/`isUuid` ab. Die Engine ist als eigenständiger Vertrag dokumentiert (Zeile 2) und wird in Phase 11 direkt genutzt.
**Fix:** In `makeStores` dieselbe Regel wie das Schema anwenden, bevor SQL läuft:
```js
import { isUuid } from '../../src/data/schema.js';
const validKey = (name, key) => name === 'meta' ? typeof key === 'string' : isUuid(key);
// get: if (!validKey(name, key)) return undefined;
// delete: if (!validKey(name, key)) return;
// getAllByIndex byColumn/byTask: if (eq !== undefined && !isUuid(eq)) return [];
```

### WR-04: `meta.getAll()` sortiert nach Datenbank-Collation statt nach IDB-Code-Unit-Ordnung

**Datei:** `server/db/pg-engine.mjs:65` (Spalte `meta.key` aus `server/migrations/0001_init.sql:2` ohne `collate "C"`)
**Problem:** Der Dateikopf verspricht „IDB-Sortierung“. `sort_key` hat deshalb bewusst `collate "C"`. `meta.key` nutzt dagegen die Standard-Collation der Datenbank (im Docker-Image typischerweise `en_US.utf8`), und `order by key` sortiert damit locale-abhängig: `'Zeta'` kommt nach `'alpha'`, in IDB/Memory davor. Die Reihenfolge von `exportSnapshot().meta` und damit von Export-JSON und künftigen ETags hängt so von der Server-Locale ab. Der Paritätstest (`pg-engine.db.test.mjs:179-211`) prüft `meta` nicht.
**Fix:**
```js
return tx`${base} order by key collate "C"`;
```
Den Paritätstest zusätzlich um `meta.getAll()` mit Schlüsseln in gemischter Schreibweise erweitern.

### WR-05: Lone Surrogates werden je nach Spalte still ersetzt oder abgelehnt (Datenveränderung)

**Datei:** `server/db/mappers.mjs:28-58`, `server/db/pg-engine.mjs:80-90`
**Problem:** `schema.js` lässt Strings mit ungepaarten UTF-16-Surrogaten zu. Die können per Paste im Browser oder per `JSON.parse('"\\ud800"')` aus einem API-Body in Phase 11 entstehen. postgres.js kodiert `text`-Parameter als UTF-8, und Node ersetzt ein Lone Surrogate dabei still durch U+FFFD. Titel, Beschreibung, Namen usw. werden also **ohne Fehler verändert gespeichert**, der Round-Trip stimmt nicht. In `jsonb` (subtasks, meta) erzeugt `JSON.stringify` dagegen `"\ud800"`, und Postgres lehnt das ab → `VALIDATION`. MemoryEngine und IdbEngine speichern den String unverändert. Dasselbe Feld verhält sich so je nach Engine und Spalte dreifach verschieden. NUL wurde bewusst behandelt (09-01), Surrogates nicht.
**Fix:** Die Regel einheitlich machen. Entweder schon in `schema.js` `str()` ungültige Strings ablehnen (`!value.isWellFormed()` → `code: 'invalid'`, dann identisch in allen Engines), oder in `toRow` vor dem Schreiben prüfen und `ValidationError` werfen. Dazu ein Test analog zu den NUL-Tests (`pg-engine.db.test.mjs:271-292`).

### WR-06: Datenbank erzwingt sicherheitsrelevante Invarianten nicht (Anhangstyp, Ordnungsschlüssel, Enums)

**Datei:** `server/migrations/0002_entities.sql:8,24,45,59-68`
**Problem:** `schema.js` legt fest: „Kein SVG/HTML: aktive Inhalte werden nie als Anhang gespeichert“ (`ATTACHMENT_TYPES`). Dazu kommen eine Größe von höchstens 5 MiB, `orderKey` mit höchstens 64 Zeichen aus `[0-9A-Za-z]` und `LABEL_COLORS`. Die Migration prüft nur `priority`, `wip_limit`, `version` und `size >= 0`. `attachments.type` akzeptiert jeden Text, etwa `image/svg+xml` oder `text/html`. `labels.color` ist frei, und `sort_key` ist weder in Länge noch Zeichensatz begrenzt (unter `collate "C"` sortieren Nicht-ASCII-Zeichen dann anders als `keyBetween` erwartet). `replaceAll` schreibt Datensätze laut eigener Doku „keine eigene Validierung hier“ direkt in die Engine. Ein fehlerhafter oder umgangener Import- bzw. Server-Pfad legt dann aktive Inhalte ab, die in Phase 11 mit dem gespeicherten `type` ausgeliefert würden.
**Fix:** Defense-in-Depth per CHECK in einer neuen Migration 0003 (0002 nicht ändern, falls schon angewendet):
```sql
alter table attachments add constraint attachments_type check (type in ('image/png','image/jpeg','image/webp','image/gif'));
alter table attachments add constraint attachments_size_max check (size <= 5242880);
alter table columns add constraint columns_sort_key check (sort_key ~ '^[0-9A-Za-z]{1,64}$');
alter table tasks add constraint tasks_sort_key check (sort_key ~ '^[0-9A-Za-z]{1,64}$');
alter table labels add constraint labels_color check (color in ('cyan','teal','green','amber','orange','red','pink','violet','blue','slate'));
```
Außerdem in Phase 11 Anhänge immer mit `X-Content-Type-Options: nosniff` und `Content-Disposition` ausliefern.

## Info

### IN-01: `Object.freeze(new Set(...))` macht das Set nicht unveränderlich

**Datei:** `server/db/pg-errors.mjs:11-18`
**Problem:** `freeze` sperrt nur Eigenschaften, nicht den internen Set-Speicher. `CONFLICT.add('x')` funktioniert weiterhin. Das `freeze` täuscht eine Garantie vor, die es nicht gibt.
**Fix:** `freeze` entfernen oder die Sets nicht exportieren (sie sind ohnehin modulintern).

### IN-02: `jsonb` ordnet Objektschlüssel um

**Datei:** `server/db/pg-engine.mjs:86`, `server/migrations/0002_entities.sql:51`
**Problem:** Subtasks werden als `{id, title, done}` geschrieben und als `{id, done, title}` gelesen, weil jsonb nach Schlüssellänge sortiert. Das gilt auch für meta-Objekte. `deepEqual` merkt das nicht, `JSON.stringify` aber schon: Export-Dateien und künftige ETags/Hashes unterscheiden sich zwischen den Engines.
**Fix:** In `fromRow('tasks')` die Subtasks kanonisch neu aufbauen (`subtasks.map(({ id, title, done }) => ({ id, title, done }))`) oder bewusst dokumentieren, dass die Schlüsselreihenfolge nicht Teil des Vertrags ist.

### IN-03: Toter Code bzw. unbenutzte Parameter

**Datei:** `server/db/pg-engine.mjs:27,140`, `server/db/mappers.mjs:14,54-55,94-95`
**Problem:** `q.all` wird übergeben, aber nie gelesen. `COLUMNS.meta`, `toRow('meta')` und `fromRow('meta')` nutzt die Engine nicht, denn sie baut meta-SQL und Rückgabe selbst.
**Fix:** Entfernen oder in der Engine tatsächlich verwenden.

### IN-04: Test-Helfer schreibt den reservierten Schlüssel hart

**Datei:** `server/test/helpers/pg-repo.mjs:16`
**Problem:** `'schema_origin'` ist doppelt gepflegt. Kommen weitere `RESERVED_META_KEYS` hinzu, löscht `resetDb` sie.
**Fix:** `` sql`delete from meta where key <> all(${RESERVED_META_KEYS})` `` mit Import aus `mappers.mjs`.

### IN-05: DOM-Freiheitstest scheitert mit unklarer Meldung, wenn `index.js` fehlt

**Datei:** `test/unit/data-dom-free.test.mjs:27,32`
**Problem:** `index.js` steht nicht in der `must`-Liste. Fehlt die Datei, liefert `urls.find(...)` `undefined`, und `import(undefined)` wirft eine irreführende Fehlermeldung im Kindprozess.
**Fix:** `'index.js'` in die `must`-Liste aufnehmen.

### IN-06: `by.slice(0, 64)` kann ein Surrogatpaar zerschneiden

**Datei:** `server/db/pg-engine.mjs:168`
**Problem:** Mit einem Emoji an Position 63/64 entsteht ein Lone Surrogate, das als U+FFFD im change_log landet (vgl. WR-05).
**Fix:** `Array.from(by).slice(0, 64).join('')` oder vorher `toWellFormed()`.

### IN-07: Server-Module ohne `// @ts-check`

**Datei:** `server/db/mappers.mjs:1`, `server/db/pg-engine.mjs:1`, `server/db/pg-errors.mjs:1`
**Problem:** CLAUDE.md legt JSDoc plus `// @ts-check` als Typsicherheitsstrategie fest, und `src/data/*` hält sich daran. Die neuen Server-Module haben JSDoc, werden aber nicht geprüft.
**Fix:** `// @ts-check` ergänzen und die entstehenden Typfehler beheben.

### IN-08: Test für die by-Isolation erzwingt nicht dieselbe Verbindung

**Datei:** `server/test/change-log.db.test.mjs:94-101`
**Problem:** Der Test soll zeigen, dass `set_config(..., true)` nicht in die nächste Transaktion derselben Pool-Verbindung durchsickert. Bei `dbPoolMax: 4` ist nicht garantiert, dass die drei Transaktionen dieselbe Verbindung nutzen. Der Test bliebe also grün, selbst wenn `is_local` auf `false` stünde und die Verbindungen wechselten.
**Fix:** Für diesen Test einen eigenen Pool mit `max: 1` verwenden.

### IN-09: `close()` ist ein No-op ohne Closed-Zustand

**Datei:** `server/db/pg-engine.mjs:200`
**Problem:** MemoryEngine lehnt `tx` nach `close()` ab (`engine closed`), PgEngine führt weiter aus. Heute schützt nur das Repository mit seinem eigenen `#closed`-Flag. Direkte Engine-Nutzer in Phase 11 bekommen ein abweichendes Verhalten.
**Fix:** Ein `#closed`-Flag setzen und `tx` danach mit `StorageUnavailableError('closed')` ablehnen. Den Pool weiterhin nicht beenden.

---

_Geprüft: 2026-12-25T12:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
