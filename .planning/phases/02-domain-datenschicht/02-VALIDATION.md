---
phase: 2
slug: domain-datenschicht
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-22
---

# Phase 2 — Validation Strategy

> Validierungsvertrag pro Phase: legt fest, wann während der Ausführung welche Tests laufen.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (Node 26) + `@playwright/test` 1.66.1 (Edge standardmäßig, Firefox/WebKit mit `ALL_BROWSERS=1`) |
| **Config file** | `playwright.config.js`, Unit-Glob in `package.json` |
| **Quick run command** | `node --test test/unit/fractional-index.test.mjs test/unit/schema.test.mjs test/unit/repository-memory.test.mjs test/unit/errors-map.test.mjs && npm run lint` |
| **Full suite command** | `npm test` + `ALL_BROWSERS=1 npx playwright test test/e2e/repository-idb.spec.js` |
| **Estimated runtime** | ~60 Sekunden (schnell), ~180 Sekunden (komplett) |

---

## Sampling Rate

- **Nach jedem Task-Commit:** Quick-Run
- **Nach jeder Plan-Welle:** `npm run test:fast` + `npx playwright test test/e2e/repository-idb.spec.js`
- **Vor `/gsd:verify-work`:** `npm test` und die Browsermatrix grün
- **Max feedback latency:** 60 Sekunden

---

## Per-Task Verification Map

| Req | Verhalten | Testtyp | Automated Command | File Exists | Status |
|-----|-----------|---------|-------------------|-------------|--------|
| DAT-01 | CRUD, UUID, `version`, Zeitstempel | contract (Node + Browser) | `node --test test/unit/repository-memory.test.mjs` / `npx playwright test test/e2e/repository-idb.spec.js` | ❌ W0 | ⬜ pending |
| DAT-01 | Conflict/NotFound/Validation (über `code`) | contract | wie oben | ❌ W0 | ⬜ pending |
| DAT-01 | Fractional Index, `moveTask`/`moveColumn` | unit + contract | `node --test test/unit/fractional-index.test.mjs` | ❌ W0 | ⬜ pending |
| DAT-01 | Blob-Roundtrip, Kaskaden | contract | wie oben | ❌ W0 | ⬜ pending |
| DAT-05 | Daten überleben ein Neuladen | e2e | `npx playwright test test/e2e/repository-idb.spec.js -g reload` | ❌ W0 | ⬜ pending |
| DAT-05 | persist()-Anfrage, `storageStatus()` | e2e | `... -g persist` | ❌ W0 | ⬜ pending |
| DAT-05 | Quota → `QuotaError` → Toast | unit + e2e | `node --test test/unit/errors-map.test.mjs` | ❌ W0 | ⬜ pending |
| Roadmap SC4 | Migration v1→v2 ohne Datenverlust | e2e | `... -g migration` | ❌ W0 | ⬜ pending |
| D-05/D-06 | Konto-Isolation, Zwei-Tab-Events, versionchange | e2e | `... -g "tab\|isolation\|versionchange"` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `test/contract/cases.mjs`, `assert.mjs`, `browser-runner.mjs`: gemeinsame Suite
- [ ] `test/unit/fractional-index.test.mjs`, `schema.test.mjs`, `repository-memory.test.mjs`, `errors-map.test.mjs`
- [ ] `test/e2e/repository-idb.spec.js`
- [ ] `npx playwright install firefox webkit`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Blob-, Quota- und Eviction-Verhalten in echtem Safari | DAT-05 | Playwright-WebKit unter Windows ist kein echtes Safari | Auf Mac/iOS: Anhang speichern, neu laden, `storageStatus()` prüfen (spätestens Phase 7) |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
