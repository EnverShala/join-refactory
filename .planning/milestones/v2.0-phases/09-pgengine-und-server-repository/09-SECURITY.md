---
phase: 9
slug: pgengine-und-server-repository
status: verified
threats_total: 21
threats_closed: 21
threats_open: 0
asvs_level: 1
created: 2026-12-25
---

# Phase 9 — Security

> Sicherheitsvertrag der Phase: Bedrohungsregister, akzeptierte Risiken, Audit-Spur.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Repository zu Postgres | PgEngine über postgres.js-Pool, Loopback | Parametrisierte SQL, Entitätsdaten, Blobs |
| Schema/Migrationen | server/migrations/0002-0004 | DDL, Constraints, Trigger |
| Fehlerpfad zu Aufrufer | mapPgError, Repository-Fehler | Fehlercodes; Rohfehler nur als `cause` |
| Test zu Datenbank | createTestDb gegen Wegwerf-DB | Testdaten |

---

## Threat Register

| Threat ID | Category | Component | Disposition | Mitigation (Evidenz) | Status |
|-----------|----------|-----------|-------------|----------------------|--------|
| T-09-01 | Tampering | Erledigt-Invariante | mitigate | 0002_entities.sql:19 `columns_one_done exclude ... deferrable initially deferred`; 23P01 in CONFLICT-Set (pg-errors.mjs:10); Test migrate.db.test.mjs:108-109 (condeferrable) | closed |
| T-09-02 | Info Disclosure | change_log | mitigate | 0002_entities.sql:77-84 Tabelle nur seq, entity, id, op, by, at; Trigger log_change:86-94 schreibt nur id/op/by | closed |
| T-09-03 | Info Disclosure | pg-errors.mjs | mitigate | pg-errors.mjs:55-72 Rohfehler nur als `cause`, Meldungen ohne SQL, Kommentar Z. 2 für Phase 11; Test pg-errors.test.mjs:17,60,74-75 (`'query' in m === false`) | closed |
| T-09-04 | Tampering | Migrationsintegrität | mitigate | migrate.mjs:18 SHA-256-Checksumme, driftError:56; git log: 0001 und 0002 je nur im Anlage-Commit (2c22b02, c61898f), unverändert | closed |
| T-09-05 | DoS | NUL-Eingaben | mitigate | pg-errors.mjs: Klasse 22, `NUL_CHARACTER`, `UNDEFINED_VALUE` -> ValidationError; Tests pg-engine.db.test.mjs:375-394, pg-errors.test.mjs:21-25,55-59 | closed |
| T-09-SC | Tampering | Paketinstallation | accept | AR-09-01 | closed |
| T-09-06 | Tampering | SQL-Bau | mitigate | grep `unsafe` in db/pg-engine.mjs, pg-errors.mjs, mappers.mjs = 0 Treffer; Identifier nur über `tx(COLUMNS[store])`/`tx(TABLES[store])` (pg-engine.mjs:72,97-100), Store-Name per `Object.hasOwn(STORE_DEFS)` geprüft (Z. 255) | closed |
| T-09-07 | Tampering | Lost Update | mitigate | pg-engine.mjs:268 `pg_advisory_xact_lock(WRITE_LOCK)` in jeder readwrite-Tx (Z. 259 READ COMMITTED); Test pg-concurrency.db.test.mjs:25-42 | closed |
| T-09-08 | Spoofing | `by`/`join.by` | mitigate | pg-engine.mjs:238 `slice(0, 64)`, Z. 267 `set_config('join.by', ${by ?? ''}, true)` (tx-lokal, leer statt Altwert); Trigger nullif; Tests change-log.db.test.mjs:94-106 | closed |
| T-09-09 | DoS | Pool/Lock-Warteschlange | accept | AR-09-02; zusätzlich gehärtet: lock_/statement_/idle-Timeouts (pg-engine.mjs:264-266, WR-01), Test pg-engine.db.test.mjs:489 | closed |
| T-09-10 | Tampering | meta `schema_origin` | mitigate | RESERVED_META_KEYS (mappers.mjs), pg-engine.mjs:65,84,169,179 (Lesen ausgeblendet, put/delete werfen, clear schließt aus); Tests pg-engine.db.test.mjs:108-122 | closed |
| T-09-11 | Info Disclosure | Fehlerpfad tx | mitigate | pg-engine.mjs:276 `throw mapPgError(e)`; Rohfehler nur `cause`; Test pg-errors.test.mjs:66-75 | closed |
| T-09-12 | Tampering | DB-Ziel der Tests | mitigate | Alle DB-Tests nutzen `createTestDb()` (pg-engine/pg-concurrency/change-log/migrate.db.test.mjs); Unreachable-Fall nur `127.0.0.1:1` (pg-engine.db.test.mjs:504); assertSafeTestTarget aus Phase 8 (T-08-12) | closed |
| T-09-13 | Tampering | Erledigt-Invariante (Test) | mitigate | pg-engine.db.test.mjs:80-100 CONFLICT beim Commit plus Rollback | closed |
| T-09-14 | DoS | NUL-Eingaben (Test) | mitigate | pg-engine.db.test.mjs:375-394, 455-467 (NUL und Lone Surrogates -> VALIDATION) | closed |
| T-09-15 | EoP | data-dom-free.test.mjs | accept | AR-09-03 | closed |
| T-09-16 | Tampering | Lost Update (Test) | mitigate | pg-concurrency.db.test.mjs:25-42 genau ein Sieger, CONFLICT mit currentVersion 2 | closed |
| T-09-17 | Repudiation | change_log-Vollständigkeit | mitigate | Trigger auf 5 Tabellen (0002:99-103); Tests change-log.db.test.mjs:36-100,120-139 (Kaskade, Upsert, Rollback, seq-Blöcke) | closed |
| T-09-18 | Info Disclosure | change_log-Inhalt (Test) | mitigate | change-log.db.test.mjs:141-144 Spalten exakt at, by, entity, id, op, seq | closed |
| T-09-19 | Spoofing | `by` über Pool-Verbindung | mitigate | change-log.db.test.mjs:94-100 Ergebnis `[null, 'x', null]` | closed |
| T-09-20 | DoS | Lock-Stau | accept | AR-09-02 | closed |

*Status: open · closed*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-09-01 | T-09-SC | Keine neuen Pakete in Phase 9; postgres 4.3.0 seit Phase 8 gepinnt (T-08-SC). | Phase 9 Plan 01 | 2026-12-25 |
| AR-09-02 | T-09-09, T-09-20 | Globaler Schreib-Lock serialisiert Writes; Pool-Grenze aus Config, kurze Transaktionen. Restrisiko durch lock_timeout 5 s, statement_timeout 15 s, idle-in-tx 30 s abgefedert (Review-Fix WR-01). Last belegt mit 12 parallelen Moves (pg-concurrency.db.test.mjs:49-71). Weitere Härtung Phase 14; offen für Phase 11: Blobs vor `tx()` materialisieren. | Phase 9 Plan 02/04 | 2026-12-25 |
| AR-09-03 | T-09-15 | Kindprozess lädt nur repo-eigene Module; Pfade per JSON (`DATA_MODULES`) statt Code-Konkatenation (data-dom-free.test.mjs:20-38). | Phase 9 Plan 03 | 2026-12-25 |

---

## Unregistered Flags

Keine. Hinweis (informativ): Review-Fixes führten 0003_invariants.sql und 0004_blob_size.sql ein (Defense-in-Depth: Größen-/Typ-Checks, `octet_length(data) <= 5242880`); sie stärken T-09-05/T-09-01 und schaffen keine neue Angriffsfläche.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-25 | 21 | 21 | 0 | gsd-security-auditor |
