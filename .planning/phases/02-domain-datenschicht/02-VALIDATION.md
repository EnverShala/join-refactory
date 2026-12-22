---
phase: 2
slug: domain-datenschicht
status: complete
nyquist_compliant: true
wave_0_complete: true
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
| DAT-01 | CRUD, UUID, `version`, Zeitstempel | contract (Node + Browser) | `node --test test/unit/repository-memory.test.mjs` / `npx playwright test test/e2e/repository-idb.spec.js` | ✅ | ✅ green |
| DAT-01 | Conflict/NotFound/Validation (über `code`) | contract | wie oben | ✅ | ✅ green |
| DAT-01 | Fractional Index, `moveTask`/`moveColumn` | unit + contract | `node --test test/unit/fractional-index.test.mjs` | ✅ | ✅ green |
| DAT-01 | Blob-Roundtrip, Kaskaden | contract | wie oben | ✅ | ✅ green |
| DAT-05 | Daten überleben ein Neuladen | e2e | `npx playwright test test/e2e/repository-idb.spec.js -g reload` | ✅ | ✅ green |
| DAT-05 | persist()-Anfrage, `storageStatus()` | e2e | `... -g persist` | ✅ | ✅ green |
| DAT-05 | Quota → `QuotaError` → Toast | unit + e2e | `node --test test/unit/errors-map.test.mjs` | ✅ | ✅ green |
| Roadmap SC4 | Migration v1→v2 ohne Datenverlust | e2e | `... -g migration` | ✅ | ✅ green |
| D-05/D-06 | Konto-Isolation, Zwei-Tab-Events, versionchange | e2e | `... -g "tab\|isolation\|versionchange"` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `test/contract/cases.mjs`, `assert.mjs`, `browser-runner.mjs`: gemeinsame Suite
- [x] `test/unit/fractional-index.test.mjs`, `schema.test.mjs`, `repository-memory.test.mjs`, `errors-map.test.mjs`
- [x] `test/e2e/repository-idb.spec.js`
- [x] `npx playwright install firefox webkit`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Blob-, Quota- und Eviction-Verhalten in echtem Safari (offen, siehe `.planning/MORNING-CHECKS.md`) | DAT-05 | Playwright-WebKit unter Windows ist kein echtes Safari und kann keine Blobs in IndexedDB speichern (Blob-Fälle dort übersprungen) | Auf Mac/iOS: Anhang speichern, neu laden, `storageStatus()` prüfen (spätestens Phase 7) |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 60s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** 2026-12-22 (Nachtlauf, automatisch)
