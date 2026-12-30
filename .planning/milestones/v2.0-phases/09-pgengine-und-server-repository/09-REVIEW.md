---
phase: 09-pgengine-und-server-repository
reviewed: 2026-12-25T18:30:00Z
depth: standard
iteration: 2
files_reviewed: 8
files_reviewed_list:
  - server/db/pg-engine.mjs
  - server/db/pg-errors.mjs
  - server/db/mappers.mjs
  - server/migrations/0003_invariants.sql
  - server/test/pg-engine.db.test.mjs
  - server/test/pg-errors.test.mjs
  - server/test/mappers.test.mjs
  - server/test/migrate.db.test.mjs
findings:
  critical: 0
  warning: 2
  info: 15
  total: 17
status: issues_found
---

# Phase 9: Code-Review-Bericht (Re-Review, Iteration 2)

**Geprüft:** 2026-12-25T18:30:00Z
**Tiefe:** standard
**Dateien:** 8 (Diff `f2d6435..HEAD`, Commits 8d98ed4 bis f2ae93a)
**Status:** issues_found

## Zusammenfassung

Geprüft wurde, ob CR-01 und WR-01 bis WR-06 aus Iteration 1 korrekt behoben sind und ob die Fixes neue Probleme einführen. Die Fehlerbilder wurden zusätzlich mit einem Probeskript gegen eine frische Test-DB (alle drei Migrationen) nachgestellt.

| Befund | Ergebnis |
|---|---|
| CR-01 `get(undefined)` | **behoben.** `select()` nutzt nur noch `q.byId === true`, `get`/`delete` prüfen vorher `validKey`. Ein Test ist vorhanden. |
| WR-01 Write-Lock ohne Timeout | **behoben.** Die Timeouts sind transaktionslokal gesetzt, die Codes `55P03`, `57014` und `25P03` werden abgebildet, ein Test ist vorhanden. Siehe IN-10 zu ungültigen Optionswerten. |
| WR-02 rohe Fehler | **behoben.** `isPgLike` deckt SQLSTATE-, PostgresError- und Treibercodes ab. Siehe IN-11/IN-12 zu Randeffekten. |
| WR-03 Schlüssel mit falschem Typ | **für uuid-Stores behoben, für Text-Schlüssel unvollständig.** meta-Schlüssel und `byOrder` prüfen nur `typeof === 'string'`. Siehe den neuen Befund WR-01. |
| WR-04 meta-Sortierung | **behoben** (`collate "C"`, mit Paritätstest). |
| WR-05 Lone Surrogates beim Schreiben | **behoben für `put`.** Auf dem Lesepfad (`get`/`delete` in meta) besteht das Problem weiter, siehe WR-01. |
| WR-06 DB-Invarianten | **teilweise behoben.** Die CHECKs greifen auf die Metadaten-Spalten. Die tatsächlichen Blob-Bytes sind aber nicht begrenzt, siehe WR-02. |

Neue Critical-Befunde gibt es nicht. Zwei Warnings bleiben offen. Beide sind per Probe gegen Postgres belegt.

## Warnings

### WR-01: meta-`get`/`delete` und `byOrder` mit Lone Surrogate oder NUL treffen fremde Datensätze oder brechen die Tx ab

**Datei:** `server/db/pg-engine.mjs:109,112,127-130,141-145`
**Problem:** `validKey` lässt für meta jeden String durch, `validIndexValue` für `byOrder` ebenso. Die Prüfung in `upsert` (`findIllFormedField`) betrifft nur den Schreibpfad. Zwei Fehlerbilder, beide per Probe nachgestellt:

1. **Lone Surrogate:** postgres.js kodiert den Parameter als UTF-8, und Node ersetzt `\ud800` dabei still durch U+FFFD. Ergebnis der Probe:
   - `meta.get('\ud800')` lieferte den Datensatz mit Schlüssel `'\uFFFD'`.
   - `meta.delete('\udc00')` **löschte den Datensatz `'\uFFFD'`**, danach lieferte `getAll()` `[]`.

   Die Engine liest bzw. löscht also einen anderen Datensatz als angefragt. Das ist genau das Fehlerbild von CR-01 (fremder Datensatz), nur mit anderem Auslöser. MemoryEngine liefert hier `undefined` und löscht nichts. Mit Phase 11 (z. B. `DELETE /meta/:key`, `JSON.parse` aus einem Body) ist das von außen erreichbar.
2. **NUL (`\0`):** `meta.get('a\0b')` und `columns.getAllByIndex('byOrder', 'a\0')` erzeugen `22021`. Postgres bricht die Transaktion ab, auch wenn `fn` den Fehler abfängt, und die ganze Tx endet mit `VALIDATION`. Der Code-Kommentar in Zeile 128-129 („nie ein SQL-Fehler, der die Tx abbricht (WR-03)“) stimmt damit nicht. MemoryEngine liefert `undefined` bzw. `[]`.

Der WR-03-Test (`pg-engine.db.test.mjs`) prüft nur Zahlen, `'x'` und Großschreibung, nicht diese beiden Fälle.
**Fix:** Text-Schlüssel genauso streng prüfen wie uuid-Schlüssel. Ein solcher Schlüssel kann in Postgres keinen Datensatz treffen, deshalb liefert die Engine sofort „nicht gefunden“:
```js
/** Text, den Postgres unverändert speichern kann: wohlgeformt und ohne NUL. */
const validText = (v) => typeof v === 'string' && v.isWellFormed() && !v.includes('\0');
const validKey = (store, key) => (store === 'meta' ? validText(key) : isUuid(key));
const validIndexValue = (index, eq) => (index === 'byOrder' ? validText(eq) : isUuid(eq));
```
Dazu den WR-03-Paritätstest erweitern:
- `meta.get('\ud800')` liefert `undefined`, auch wenn ein Schlüssel `'\uFFFD'` existiert.
- `meta.delete('\udc00')` lässt `'\uFFFD'` stehen.
- `meta.get('a\0b')` und `getAllByIndex('byOrder', 'a\0')` liefern `undefined` bzw. `[]`, und eine Folgeabfrage in derselben Tx läuft.

### WR-02: Blob-Bytes sind weder an `size` noch an das 5-MiB-Limit gebunden (WR-06 greift nicht auf die Daten)

**Datei:** `server/db/pg-engine.mjs:96-99`, `server/migrations/0003_invariants.sql:9`
**Problem:** `attachments_size_max` prüft nur die deklarierte Spalte `size`. Die Bytes landen ungeprüft in `attachment_blobs.data`, und die Engine vergleicht `record.size` nicht mit `record.blob.size`. Probe auf dem Pfad, den WR-06 absichern soll (direkter Engine-Aufruf an der Validierung vorbei, wie bei `replaceAll`): Ein Datensatz mit `size: 1` und einem 6-MiB-Blob wurde angenommen, `octet_length(data)` lieferte `6291456`.

Die Defense-in-Depth-Invariante „höchstens 5 MiB“ gilt damit nur für die Metadaten. In Phase 11 würde der Server außerdem einen `Content-Length` bzw. `size` melden, der nicht zu den ausgelieferten Bytes passt. Der Blob-Typ (`blob.type: 'text/html'` in der Probe) wird verworfen, weil `fromRow` den Blob mit `row.type` neu baut. Das ist unkritisch, sollte aber bewusst so bleiben.
**Fix:** Beide Ebenen absichern, in einer neuen Migration `0004` (0003 ist bereits angewendet, also nicht mehr ändern):
```sql
alter table attachment_blobs add constraint attachment_blobs_size_max
  check (octet_length(data) <= 5242880);
```
Dazu in `upsert` vor dem Insert:
```js
if (store === 'attachments') {
  const data = Buffer.from(await record.blob.arrayBuffer());
  if (data.length !== record.size) throw new ValidationError([{ field: 'blob', code: 'invalid' }]);
  ...
}
```
Für die Gleichheit von `size` und Bytes reicht die Engine-Prüfung. Ein CHECK über zwei Tabellen ginge nur per Trigger.

## Info

### IN-01: `Object.freeze(new Set(...))` macht das Set nicht unveränderlich (offen)

**Datei:** `server/db/pg-errors.mjs:11-26`
**Problem:** `freeze` sperrt den internen Set-Speicher nicht, `CONFLICT.add('x')` funktioniert weiterhin. Das neue `DRIVER_INVALID` übernimmt das Muster.
**Fix:** `freeze` entfernen. Die Sets sind ohnehin modulintern.

### IN-02: `jsonb` ordnet Objektschlüssel um (offen)

**Datei:** `server/db/pg-engine.mjs:91`, `server/db/mappers.mjs:111`
**Problem:** Subtasks werden als `{id, title, done}` geschrieben und als `{id, done, title}` gelesen. `JSON.stringify` von Export und künftigen ETags unterscheidet sich deshalb zwischen den Engines.
**Fix:** In `fromRow('tasks')` kanonisch neu aufbauen oder bewusst dokumentieren.

### IN-03: Toter Code bzw. unbenutzte Parameter (offen)

**Datei:** `server/db/pg-engine.mjs:28,160`, `server/db/mappers.mjs:14,80-81,120-121`
**Problem:** `q.all` wird übergeben, aber nie gelesen. `COLUMNS.meta`, `toRow('meta')` und `fromRow('meta')` sind ungenutzt.
**Fix:** Entfernen oder verwenden.

### IN-04: Test-Helfer schreibt den reservierten Schlüssel hart (offen, nicht im Umfang dieser Iteration)

**Datei:** `server/test/helpers/pg-repo.mjs:16`
**Fix:** `RESERVED_META_KEYS` aus `mappers.mjs` importieren.

### IN-05: DOM-Freiheitstest scheitert mit unklarer Meldung, wenn `index.js` fehlt (offen, nicht im Umfang)

**Datei:** `test/unit/data-dom-free.test.mjs:27,32`
**Fix:** `'index.js'` in die `must`-Liste aufnehmen.

### IN-06: `by.slice(0, 64)` kann ein Surrogatpaar zerschneiden (offen)

**Datei:** `server/db/pg-engine.mjs:200`
**Problem:** Ein Emoji an Position 63/64 ergibt ein Lone Surrogate, das als U+FFFD im change_log landet. Inzwischen widerspricht das auch der WR-05-Regel, die Lone Surrogates sonst ablehnt.
**Fix:** `Array.from(by).slice(0, 64).join('')` oder vorher `toWellFormed()`.

### IN-07: Server-Module ohne `// @ts-check` (offen)

**Datei:** `server/db/mappers.mjs:1`, `server/db/pg-engine.mjs:1`, `server/db/pg-errors.mjs:1`
**Problem:** Mit `@ts-check` würde u. a. IN-11 sofort auffallen.
**Fix:** `// @ts-check` ergänzen.

### IN-08: Test für die by-Isolation erzwingt nicht dieselbe Verbindung (offen, nicht im Umfang)

**Datei:** `server/test/change-log.db.test.mjs:94-101`
**Fix:** Eigener Pool mit `max: 1`.

### IN-09: `close()` ist ein No-op ohne Closed-Zustand (offen)

**Datei:** `server/db/pg-engine.mjs:243`
**Fix:** Ein `#closed`-Flag setzen und `tx` danach mit `StorageUnavailableError('closed')` ablehnen.

### IN-10: Zu große Timeout-Optionen lassen jeden Schreibvorgang mit VALIDATION scheitern

**Datei:** `server/db/pg-engine.mjs:187,198-205`
**Problem:** `ms()` prüft nur „positive Ganzzahl“. Postgres akzeptiert für diese GUCs höchstens `2147483647` ms. Probe: `new PgEngine(sql, { lockTimeoutMs: 1e12 })` lässt jede Schreib-Tx mit `22023` → `VALIDATION` scheitern. Der Aufrufer sieht dann einen Datenfehler statt eines Konfigurationsfehlers. Die Optionen kommen heute nur aus Code, später womöglich aus `config.mjs`/env.
**Fix:** `Number.isInteger(v) && v > 0 && v <= 2_147_483_647`, oder ungültige Werte im Konstruktor mit `RangeError` ablehnen.

### IN-11: Reason `'internal'` fehlt im JSDoc-Typ von `StorageUnavailableError`

**Datei:** `server/db/pg-errors.mjs:74` (vgl. `src/data/errors.js:66`)
**Problem:** Der Typ erlaubt nur `'unavailable'|'closed'|'version-downgrade'|'blob-unsupported'`. Der neue Reason `'internal'` ist damit nicht Teil des dokumentierten Vertrags. Im Client fällt `storage-notice.js:38` still auf `'unavailable'` zurück. Phase 11 soll laut Fix-Bericht `internal` auf 500 abbilden, braucht dafür aber einen Vertrag.
**Fix:** Den Union-Typ in `errors.js` um `'internal'` erweitern (in Phase 11 zusammen mit dem HTTP-Mapping).

### IN-12: `isPgLike` erfasst auch Fehler aus App-Code in `fn` (Node-Systemcodes, `ABORT_ERR`)

**Datei:** `server/db/pg-errors.mjs:21,36,43-48`
**Problem:** `DRIVER_CODE_RE` trifft jeden Großbuchstaben-Code ohne `ERR_`-Präfix, z. B. `ABORT_ERR` (AbortController), `ENOENT` und `EACCES` (fs). `ECONNRESET` steht sogar in `UNAVAILABLE`. Bricht in Phase 11 ein Client den Upload ab, während `fn` den Request-Stream liest, meldet die Engine `STORAGE_UNAVAILABLE (unavailable)`, also einen DB-Ausfall bzw. 503 statt eines Client-Abbruchs. Das passt zur offenen Empfehlung, Blobs vor `tx()` zu materialisieren.
**Fix:** Entweder als bekannte Einschränkung dokumentieren oder in `tx()` nur Fehler mappen, die aus Treiberaufrufen stammen. Dazu Fehler aus `fn` vorher markieren, z. B. `fn` in eigenes try/catch hüllen und Nicht-Pg-Fehler mit einem Symbol kennzeichnen.

### IN-13: Erlaubte Werte doppelt gepflegt (SQL vs. `schema.js`), kein Drift-Test

**Datei:** `server/migrations/0003_invariants.sql:8,9,13-14,18`
**Problem:** `ATTACHMENT_TYPES`, `LABEL_COLORS`, `LIMITS.attachmentBytes` und `ORDER_RE` stehen jetzt zusätzlich hart in SQL. Der WR-06-Test listet nur Constraint-Namen. Kommt in `schema.js` eine Farbe oder ein Typ hinzu, lehnt die DB gültige Datensätze mit `VALIDATION` ab, und kein Test fällt um.
**Fix:** Einen DB-Test ergänzen, der `pg_get_constraintdef` parst bzw. für jeden Wert aus `LABEL_COLORS`/`ATTACHMENT_TYPES` einen erfolgreichen Insert prüft.

### IN-14: Engine-Divergenz bei Lone Surrogates besteht bewusst weiter

**Datei:** `server/db/pg-engine.mjs:81-82`
**Problem:** PgEngine lehnt Lone Surrogates jetzt ab, MemoryEngine und IdbEngine speichern sie. Ein Export aus dem Browser mit einem solchen Titel lässt sich serverseitig nicht importieren: `replaceAll` bricht komplett mit `VALIDATION` ab, und als Feld wird nur `title` genannt, ohne Datensatz-ID. Im Fix-Bericht ist das als offen für Phase 11 dokumentiert.
**Fix:** In Phase 11 `isWellFormed` in `schema.js` `str()` aufnehmen. Alternativ beim Import `toWellFormed()` anwenden.

### IN-15: WR-01-Test prüft die Transaktionslokalität auf einer beliebigen Pool-Verbindung

**Datei:** `server/test/pg-engine.db.test.mjs` (Ende des Tests „belegter Write-Lock“)
**Problem:** `select current_setting('lock_timeout')` läuft über den Pool (`dbPoolMax: 4`). Das ist nicht unbedingt die Verbindung, die zuvor die Engine-Tx ausgeführt hat. Der Test bliebe grün, auch wenn `is_local` auf `false` stünde. Das ist dieselbe Schwäche wie IN-08.
**Fix:** Den Test mit einem eigenen Pool `max: 1` für Engine und Probe ausführen.

---

_Geprüft: 2026-12-25T18:30:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
