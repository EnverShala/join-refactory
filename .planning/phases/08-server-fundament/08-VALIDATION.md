---
phase: 8
slug: server-fundament
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-24
---

# Phase 8 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` + `node:assert/strict` (Node 26.1.0 lokal) |
| **Config file** | keine; `server/package.json` Skript `test` (Wave 0 legt an) |
| **Quick run command** | `npm --prefix server test` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~5 Sekunden (Server-Tests ohne Docker), Gesamtsuite länger (E2E) |

---

## Sampling Rate

- **After every task commit:** Run `npm --prefix server test` plus `npm run lint`
- **After every plan wave:** Run `npm run test:fast` (inkl. `test:server`) und `npm run deps`
- **Before `/gsd:verify-work`:** Full suite must be green; zusätzlich manuell mit laufendem Docker: `db:up`, `db:test:up`, `test:server` ohne Skips, SC1-Browserprüfung
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 8-xx-xx | tbd | tbd | SRV-01 | — | `/api/health` 200 `{status:'ok'}` | unit | `node --test server/test/app.test.mjs` | ❌ W0 | ⬜ pending |
| 8-xx-xx | tbd | tbd | SRV-01 | — | Statik + API same-origin, CSP aus `tools/csp.mjs` auf allen Pfaden, `/server/...` 404 | integration | `node --test server/test/serve-combined.test.mjs` | ❌ W0 | ⬜ pending |
| 8-xx-xx | tbd | tbd | SRV-01 | — | `serve.mjs`-Refactor ohne Verhaltensänderung | unit | `node --test test/unit/serve.test.mjs` | ✅ | ⬜ pending |
| 8-xx-xx | tbd | tbd | SRV-01 | — | Compose valide, Ports nur Loopback | smoke | `docker compose config -q` | ❌ W0 | ⬜ pending |
| 8-xx-xx | tbd | tbd | SRV-02 | — | Dateinamen/Sortierung/Lücken/Dubletten, Checksumme LF/CRLF-gleich | unit | `node --test server/test/migrate-files.test.mjs` | ❌ W0 | ⬜ pending |
| 8-xx-xx | tbd | tbd | SRV-02 | — | Idempotent, Drift abgelehnt, Rollback, paralleler Lauf | db | `node --test server/test/migrate.db.test.mjs` | ❌ W0 | ⬜ pending |
| 8-xx-xx | tbd | tbd | SRV-03 | — | Genau 3 gepinnte Server-Deps, Root leer, Import-Scan | unit | `node --test test/unit/check-deps.test.mjs` + `npm run deps` | ⚠ erweitern | ⬜ pending |
| 8-xx-xx | tbd | tbd | SRV-05 | — | Nicht-`_test`-DB verweigert, kein Restzustand, Skip ohne DB | db + unit | `node --test server/test/test-db.test.mjs` | ❌ W0 | ⬜ pending |
| 8-xx-xx | tbd | tbd | SRV-06 | — | Defaults, Pflicht-Fehlerliste, kein Passwort in Meldung, `.env` ignoriert | unit | `node --test server/test/config.test.mjs` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky* — Task-IDs füllt der Planer/Executor.

---

## Wave 0 Requirements

- [ ] `server/` Gerüst: `package.json`, `.npmrc`, Lockfile, `npm --prefix server ci`
- [ ] `server/test/helpers/test-db.mjs` und die oben genannten Testdateien
- [ ] Wrapper für `test:server`, falls `server/node_modules` fehlt
- [ ] `check-deps`-Erweiterung (Server-Allowlist, Import-Scan `server/**/*.mjs`) mit Tests
- [ ] `.gitignore` (`.env`, `.env.*`, `!.env.example`), `.gitattributes`
- [ ] `eslint.config.js`: `server/**` unter Node-Globals

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Echter Start, Browser-Konsole ohne CSP-Verstoß | SRV-01 | Docker-Daemon lokal aus; kein Server-Playwright-Projekt | `npm run db:up && npm run server`, Seite öffnen, Konsole prüfen |
| DB-Tests ohne Skips gegen echte Postgres | SRV-02, SRV-05 | Docker-Daemon nötig | `npm run db:test:up`, `REQUIRE_DB=1 npm run test:server` |
| Postgres-18-Volume-Pfad (`/var/lib/postgresql`) | SRV-01 | Annahme A2 der Recherche | Erster Compose-Lauf, Daten nach Neustart vorhanden |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
