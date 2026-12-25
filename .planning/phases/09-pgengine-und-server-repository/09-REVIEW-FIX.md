---
phase: 09-pgengine-und-server-repository
fixed_at: 2026-12-25T19:30:00Z
review_path: .planning/phases/09-pgengine-und-server-repository/09-REVIEW.md
iteration: 2
findings_in_scope: 2
fixed: 2
skipped: 0
status: all_fixed
---

# Phase 9: Code-Review-Fix-Bericht

**Behoben am:** 2026-12-25T17:30:00Z
**Quell-Review:** .planning/phases/09-pgengine-und-server-repository/09-REVIEW.md
**Iteration:** 1

**Zusammenfassung:**
- Findings im Umfang (Critical + Warning): 7
- Behoben: 7
- Übersprungen: 0

Alle Fixes liegen in `server/`. `src/data/*` und `test/contract/cases.mjs` sind unverändert, `0001`/`0002` ebenfalls. Neu ist die Migration `0003_invariants.sql`.

**Prüfläufe nach allen Fixes:**
- `server`: `REQUIRE_DB=1 node --test test/*.test.mjs` → 171/171 grün (vorher 160)
- `npm run deps` → ok
- `npm run lint` → ohne Befund
- `npm run test:unit` → im Haupt-Checkout 518/518 grün. Im temporären Worktree schlug nur `public/ enthält nur WOFF2-Schriften` fehl. Der Test baut seinen Pfad aus `URL.pathname`, und das scheitert am Leerzeichen im Worktree-Pfad (`Enver%20Shala`). Das liegt an der Umgebung, nicht an diesen Fixes.

## Behobene Findings

### CR-01: `get(undefined)` liefert den ersten Datensatz des Stores statt `undefined`

**Geänderte Dateien:** `server/db/pg-engine.mjs`, `server/test/pg-engine.db.test.mjs`
**Commit:** 8d98ed4
**Status:** fixed: requires human verification (Logikfehler)
**Umgesetzter Fix:**
- `select()` erkennt einen Primärschlüssel-Zugriff nur noch über das explizite Flag `q.byId === true`.
- `get(undefined|null)` liefert `undefined`, `delete(undefined|null)` macht nichts. Das entspricht der MemoryEngine.
- Neuer Paritätstest deckt Engine und `repo.meta.get(undefined)` ab.

### WR-01: Write-Lock ohne Timeout

**Geänderte Dateien:** `server/db/pg-engine.mjs`, `server/db/pg-errors.mjs`, `server/test/pg-engine.db.test.mjs`, `server/test/pg-errors.test.mjs`
**Commit:** e0bb336
**Umgesetzter Fix:**
- Vor `pg_advisory_xact_lock` setzt die Schreib-Transaktion transaktionslokal (`is_local = true`) drei Timeouts. Sie sind als `WRITE_TIMEOUTS` exportiert und lassen sich über Konstruktor-Optionen überschreiben:

  | Einstellung | Wert | Option |
  |---|---|---|
  | `lock_timeout` | 5 s | `lockTimeoutMs` |
  | `statement_timeout` | 15 s | `statementTimeoutMs` |
  | `idle_in_transaction_session_timeout` | 30 s | `idleInTxTimeoutMs` |

- `join.by` wird in derselben Abfrage gesetzt.
- `55P03`, `57014` und `25P03` werden auf `STORAGE_UNAVAILABLE` abgebildet.
- Neuer DB-Test: Bei belegtem Lock und `lockTimeoutMs: 150` kommt nach kurzer Zeit `STORAGE_UNAVAILABLE`.
- **Offen für Phase 11:** Blobs vor `tx()` materialisieren, damit der Lock nicht über Request-I/O gehalten wird. Das ist im Code kommentiert. In der Engine selbst geht das nicht, weil die Datensätze erst innerhalb von `fn` ankommen.

### WR-02: Nicht abgebildete Fehler gelangen roh nach oben

**Geänderte Dateien:** `server/db/pg-errors.mjs`, `server/test/pg-errors.test.mjs`
**Commit:** 57f9eb5
**Umgesetzter Fix:** Jeder Fehler mit Postgres- oder Treiber-Herkunft wird jetzt abgebildet. Als solcher gilt:
- ein SQLSTATE (`^[0-9A-Z]{5}$`),
- ein Fehler mit `name === 'PostgresError'` oder einem `severity`-Feld,
- ein Treiber- oder Systemcode (`^[A-Z][A-Z0-9_]+$`, außer Node-Codes `ERR_*`).

Die Zuordnung:

| Fehler | Ergebnis |
|---|---|
| `54000` | `QUOTA` |
| `53200` | `STORAGE_UNAVAILABLE` (reason `unavailable`, vorübergehend) |
| `UNDEFINED_VALUE`, `NUL_CHARACTER` | `VALIDATION` |
| alle übrigen Postgres-/Treiberfehler | `STORAGE_UNAVAILABLE` mit reason `internal` |

Phase 11 kann `unavailable` und `internal` auf 503 bzw. 500 abbilden. Plain-JS-Programmierfehler bleiben unverändert. Der Test, der das Durchreichen von `42P01` festschrieb, ist angepasst. Neue Tests prüfen außerdem, dass `query` und `table_name` nicht am gemappten Fehler hängen.

### WR-03: Schlüssel mit falschem Typ brechen die Transaktion ab

**Geänderte Dateien:** `server/db/pg-engine.mjs`, `server/test/pg-engine.db.test.mjs`
**Commit:** 39e44db
**Status:** fixed: requires human verification (Logikfehler)
**Umgesetzter Fix:** Vor jedem SQL prüft die Engine die Schlüssel mit `validKey` und `validIndexValue`. Dafür importiert sie `isUuid` aus `schema.js`, ändert die Datei aber nicht.

| Zugriff | Erlaubter Schlüssel |
|---|---|
| meta | String |
| uuid-Stores und `byColumn`/`byTask` | `isUuid` |
| `byOrder` | String |

- Bei ungültigem Schlüssel liefert `get` `undefined`, `getAllByIndex` `[]`, und `delete` macht nichts.
- Großgeschriebene UUIDs treffen keine kleingeschriebenen Datensätze mehr.
- Ein Paritätstest gegen MemoryEngine zeigt außerdem, dass die Transaktion danach weiterläuft.

### WR-04: `meta.getAll()` sortiert nach Datenbank-Collation

**Geänderte Dateien:** `server/db/pg-engine.mjs`, `server/test/pg-engine.db.test.mjs`
**Commit:** 6a1d4a8
**Umgesetzter Fix:**
- `order by key collate "C"`.
- Neuer Paritätstest mit gemischter Schreibweise. Die Test-DB nutzt `en_US.utf8`, der Test erkennt den alten Fehler also tatsächlich.
- Hinweis: `"C"` sortiert UTF-8-Bytes, also nach Codepoints. Von der UTF-16-Ordnung weicht das nur ab, wenn Zeichen aus U+E000–U+FFFF mit Astral-Zeichen verglichen werden. Für meta-Schlüssel ist das vernachlässigbar.

### WR-05: Lone Surrogates werden je nach Spalte still ersetzt oder abgelehnt

**Geänderte Dateien:** `server/db/mappers.mjs`, `server/db/pg-engine.mjs`, `server/test/mappers.test.mjs`, `server/test/pg-engine.db.test.mjs`
**Commit:** edc878c
**Umgesetzter Fix:**
- Neues `findIllFormedField(record)` in `mappers.mjs`. Es prüft rekursiv Felder, Arrays und Plain-Objekte samt Schlüsseln, Blobs bleiben außen vor.
- `upsert` wirft vor dem Schreiben `ValidationError([{ field, code: 'invalid' }])`. Damit gilt für text- und jsonb-Spalten einheitlich `VALIDATION` statt stiller U+FFFD-Ersetzung.
- Emoji, also gepaarte Surrogate, round-trippen exakt.
- **Bewusst offen:** Die Engine-übergreifende Regel in `schema.js` (`isWellFormed` in `str()`) würde den geteilten Code ändern. Sie gehört zur Validierung in Phase 11. Bis dahin speichern MemoryEngine und IdbEngine solche Strings weiter unverändert, PgEngine lehnt sie ab.

### WR-06: Datenbank erzwingt sicherheitsrelevante Invarianten nicht

**Geänderte Dateien:** `server/migrations/0003_invariants.sql` (neu), `server/test/migrate.db.test.mjs`, `server/test/pg-engine.db.test.mjs`
**Commit:** f2ae93a
**Umgesetzter Fix:** Neue Migration `0003_invariants.sql` mit fünf CHECK-Constraints. Verstöße melden `23514` und werden zu `VALIDATION`.

| Constraint | Regel |
|---|---|
| `attachments_type` | nur png, jpeg, webp, gif |
| `attachments_size_max` | höchstens 5 MiB |
| `columns_sort_key` | `^[0-9A-Za-z]{1,64}$` |
| `tasks_sort_key` | `^[0-9A-Za-z]{1,64}$` |
| `labels_color` | nur Werte aus `LABEL_COLORS` |

- Tests: Die Constraints existieren nach der Migration, und die Engine lehnt Verstöße an der Repository-Validierung vorbei ab.
- **Zu beachten:**
  - Die Dev-DB braucht `npm run migrate`. Eine lesende Probe über die `DATABASE_URL` aus `.env` meldete `42P01` (keine Entitätstabellen erreichbar), es gibt also keine Bestandsdaten, die 0003 verletzen könnten. Bitte prüfen, ob die Dev-DB auf dem erwarteten Migrationsstand ist.
  - Die strukturelle Prüfung des Ordnungsschlüssels (`isValidKey`) ist nicht in SQL abgebildet.
  - Für Phase 11 bleibt: Anhänge mit `X-Content-Type-Options: nosniff` und `Content-Disposition` ausliefern.

---

_Behoben: 2026-12-25T17:30:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_

---

# Iteration 2

**Behoben am:** 2026-12-25T19:30:00Z
**Quell-Review:** .planning/phases/09-pgengine-und-server-repository/09-REVIEW.md (Re-Review, Iteration 2)
**Iteration:** 2

**Zusammenfassung:**
- Findings im Umfang (Critical + Warning): 2 (WR-01, WR-02)
- Behoben: 2
- Übersprungen: 0
- Zusätzlich optional mitgenommen: IN-10. IN-11 ist nicht umgesetzt (siehe unten).

Die Frontmatter oben beschreibt jetzt Iteration 2. Iteration 1 hatte 7 von 7 Findings behoben.

Alle Änderungen liegen in `server/`. `src/data/*`, `test/contract/*` und die Migrationen `0001` bis `0003` sind unverändert. Neu ist die Migration `0004_blob_size.sql`.

**Prüfläufe nach allen Fixes (im Haupt-Checkout):**
- `server`: `REQUIRE_DB=1 node --test test/*.test.mjs` → 175/175 grün (vorher 171)
- `npm run test:unit` → 518/518 grün
- `npm run deps` → ok
- `npm run lint` → ohne Befund
- `npm run migrate` → Exit 0. Die Dev-DB hat jetzt `0001` bis `0004` in `schema_migrations`, und der Constraint `attachment_blobs_size_max` ist vorhanden.

## Behobene Findings (Iteration 2)

### WR-01: meta-`get`/`delete` und `byOrder` mit Lone Surrogate oder NUL treffen fremde Datensätze oder brechen die Tx ab

**Geänderte Dateien:** `server/db/pg-engine.mjs`, `server/test/pg-engine.db.test.mjs`
**Commit:** 2fb67b0
**Status:** fixed: requires human verification (Logikfehler)
**Umgesetzter Fix:**
- Neues `validText(v)`: String, `isWellFormed()` und ohne `\0`. `validKey` für meta und `validIndexValue` für `byOrder` nutzen es statt `typeof === 'string'`.
- Ein solcher Schlüssel kann in Postgres keinen Datensatz treffen. Deshalb liefert `get` sofort `undefined` und `getAllByIndex` `[]`, und `delete` macht nichts. Es läuft kein SQL, die Tx bricht also nicht ab.
- Neuer Paritätstest gegen MemoryEngine: `meta.get('\ud800')` liefert `undefined`, obwohl `'\uFFFD'` existiert. `meta.delete('\udc00')` lässt `'\uFFFD'` stehen. NUL in `get`, `delete` und `byOrder` liefert `undefined` bzw. `[]`, und Folgeabfragen in derselben Tx laufen. Ohne den Fix schlägt der Test fehl.

### WR-02: Blob-Bytes sind weder an `size` noch an das 5-MiB-Limit gebunden

**Geänderte Dateien:** `server/migrations/0004_blob_size.sql` (neu), `server/db/pg-engine.mjs`, `server/test/pg-engine.db.test.mjs`, `server/test/migrate.db.test.mjs`
**Commit:** 73dafdc
**Umgesetzter Fix:**
- Migration `0004_blob_size.sql`: `attachment_blobs_size_max check (octet_length(data) <= 5242880)`. Verstöße melden `23514` und werden zu `VALIDATION`.
- `upsert` liest die Blob-Bytes über das neue `blobBytes(record)` **vor** dem ersten Insert. Ist `record.blob` kein `Blob` oder weicht die Byte-Länge von `record.size` ab, kommt `ValidationError([{ field: 'blob', code: 'invalid' }])`. Bisher führte ein fehlender Blob zu einem rohen `TypeError`.
- Den Blob-Typ verwirft die Engine weiterhin bewusst: `fromRow` baut den Blob mit `row.type` neu. Das steht jetzt als Kommentar im Code.
- Tests:
  - Size kleiner oder größer als die Bytes, 6 MiB mit `size: 1`, 6 MiB mit passender `size` und ein fehlender Blob ergeben jeweils `VALIDATION`, ohne dass Zeilen zurückbleiben.
  - Ein direktes SQL-Update mit 6 MiB scheitert an `attachment_blobs_size_max`.
  - Der Migrationstest prüft die Constraint-Definition.
- Hinweis: Der bestehende WR-06-Fall `size: 5 MiB + 1` mit einem 1-Byte-Blob scheitert jetzt schon an der Größenprüfung der Engine, nicht mehr am CHECK `attachments_size_max`. Das Ergebnis bleibt `VALIDATION`.

## Optional mitgenommen (Iteration 2)

### IN-10: Zu große Timeout-Optionen lassen jeden Schreibvorgang mit VALIDATION scheitern

**Geänderte Dateien:** `server/db/pg-engine.mjs`, `server/test/pg-engine.db.test.mjs`
**Commit:** 09765fa
**Umgesetzter Fix:**
- Der Konstruktor lehnt `lockTimeoutMs`, `statementTimeoutMs` und `idleInTxTimeoutMs` außerhalb von 1 bis 2147483647 (Ganzzahl) mit `RangeError` ab. Die Fehlermeldung nennt den Optionsnamen.
- Nur `undefined` fällt auf den Standardwert zurück.
- **Verhaltensänderung:** `null`, `0` oder Strings fielen bisher still auf den Standard zurück und werfen jetzt. Kein Aufrufer im Repo übergibt solche Werte.
- Der neue Test läuft ohne DB.

### IN-11: nicht umgesetzt

Der Fix braucht eine Änderung am Union-Typ in `src/data/errors.js`, und `src/data/*` ist für diese Iteration gesperrt. Er bleibt für Phase 11 offen, zusammen mit dem HTTP-Mapping.

---

_Behoben: 2026-12-25T19:30:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
