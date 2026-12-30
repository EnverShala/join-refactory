---
phase: 9
slug: pgengine-und-server-repository
status: approved
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-25
---

# Phase 9 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` + `node:assert/strict` (Node 26.1.0 lokal) |
| **Config file** | keine; Server: `server/package.json` Skript `test`, Wrapper `tools/run-server-tests.mjs` |
| **Quick run command** | `npm run test:server` (DB-Tests springen ohne Postgres mit Banner) |
| **Full suite command** | `npm run db:test:up && npm run test:server:full` plus `npm run test:unit`, `npm run deps`, `npm run lint` |
| **Estimated runtime** | ~15 Sekunden (Server inkl. DB), Unit ~10 Sekunden |

---

## Sampling Rate

- **After every task commit:** `npm run test:server` plus die betroffene Testdatei, `npm run lint`
- **After every plan wave:** `npm run test:fast` mit laufender `db-test`
- **Before `/gsd:verify-work`:** `npm run test:server:full` ohne Skips, `npm run test:unit`, `npm run deps` grün
- **Max feedback latency:** 30 Sekunden

---

## Per-Task Verification Map

| Req / Kriterium | Behavior | Test Type | Automated Command | File Exists | Status |
|-----------------|----------|-----------|-------------------|-------------|--------|
| SRV-04 / SC1 | Alle Fälle aus `cases.mjs` grün gegen `Repository + PgEngine` | integration (DB) | `cd server && node --test test/contract-pg.test.mjs` | ❌ W0 | ⬜ pending |
| SRV-04 / SC1 | Zusatzfälle: `setDoneColumn` beide Richtungen, `replaceAll`/`clearAll`/`exportSnapshot`, `schema_origin` überlebt, Rollback, Fehlerabbildung | integration (DB) | `cd server && node --test test/pg-engine.db.test.mjs` | ❌ W0 | ⬜ pending |
| SRV-04 / SC1 | Row↔Record-Round-Trip aller Entitäten | unit + DB | `cd server && node --test test/mappers.test.mjs` | ❌ W0 | ⬜ pending |
| SRV-04 / SC2 | Gleiche Version parallel: 1 Sieger, 1 `CONFLICT`; `Promise.all`-Moves eindeutig und deterministisch | integration (DB) | `cd server && node --test test/pg-concurrency.db.test.mjs` | ❌ W0 | ⬜ pending |
| SRV-04 / SC3 | Jede Änderung inkl. Kaskaden im `change_log`, `seq` aufsteigend, `by` korrekt, Rollback schreibt nichts | integration (DB) | `cd server && node --test test/change-log.db.test.mjs` | ❌ W0 | ⬜ pending |
| SRV-04 / SC3 | Migration `0002` idempotent, `0001` unverändert, `schema_origin` bleibt | integration (DB) | `cd server && node --test test/migrate.db.test.mjs` | ✅ erweitern | ⬜ pending |
| SRV-04 / SC4 | Module unter `src/data/` in Node ohne DOM-Globals importierbar | unit | `node --test test/unit/data-dom-free.test.mjs` | ❌ W0 | ⬜ pending |
| SRV-04 / Gate | Server-Importe nur Allowlist, `src/data` abhängigkeitsfrei | static | `npm run deps` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `server/test/helpers/pg-repo.mjs` (DB, `reset()`, `create()`, Assert-Adapter)
- [ ] `server/test/contract-pg.test.mjs`, `pg-engine.db.test.mjs`, `pg-concurrency.db.test.mjs`, `change-log.db.test.mjs`
- [ ] `server/test/mappers.test.mjs`, `pg-errors.test.mjs`
- [ ] `test/unit/data-dom-free.test.mjs`

---

## Manual-Only Verifications

*All phase behaviors have automated verification.*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
