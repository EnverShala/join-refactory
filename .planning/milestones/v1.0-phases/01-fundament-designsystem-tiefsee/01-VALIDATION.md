---
phase: 1
slug: fundament-designsystem-tiefsee
status: green
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-22
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (Unit), `@playwright/test` 1.66.1 + `@axe-core/playwright` 4.14.1 (E2E/a11y, Projekt `edge`), ESLint 10.17.0 |
| **Config file** | none — Wave 0 installs (`package.json`, `eslint.config.js`, `playwright.config.js`) |
| **Quick run command** | `npm run test:fast` (eslint + `node tools/contrast.mjs` + `node --test "test/unit/**/*.test.mjs"`) |
| **Full suite command** | `npm test` (test:fast + `playwright test`) |
| **Estimated runtime** | ~15 s quick, ~60 s full |

---

## Sampling Rate

- **After every task commit:** Run `npm run test:fast`
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green, plus a manual check (keyboard, Windows High Contrast, 200 % zoom)
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| FND-01 | Styleguide shows 7 base components; tokens only in `10-tokens.css` | e2e + unit | `npx playwright test test/e2e/styleguide.spec.js` ; `node --test test/unit/css-rules.test.mjs` | ✅ | ✅ green |
| FND-02 | Logo SVG, favicon (.svg/.ico), PNG icons 180/192/512 | e2e | `npx playwright test test/e2e/icons.spec.js` | ✅ | ✅ green |
| FND-03 | Theme follows the system, switch works, persisted only after a choice | e2e | `npx playwright test test/e2e/theme.spec.js` | ✅ | ✅ green |
| FND-04 | AA contrast in both themes incl. glass; forced-colors (gamma-korrektes Compositing, Tönungen auf allen Flächen, Gap-Closure 01-11) | script + e2e | `node tools/contrast.mjs` ; `npx playwright test test/e2e/forced-colors.spec.js` | ✅ | ✅ green |
| FND-05 | No foreign origins, CSP `default-src 'self'` (header = meta) | e2e + unit | `npx playwright test test/e2e/network.spec.js` ; `node --test test/unit/csp.test.mjs` | ✅ | ✅ green |
| FND-06 | DE/EN switch, `lang`, Intl formats, key parity | unit + e2e | `node --test test/unit/i18n.test.mjs` ; `npx playwright test test/e2e/i18n.spec.js` | ✅ | ✅ green |
| FND-07 | reduced-motion → 0 s transitions | e2e | `npx playwright test test/e2e/reduced-motion.spec.js` | ✅ | ✅ green |
| FND-08 | 320 px without horizontal scroll, targets ≥ 24 px | e2e | `npx playwright test test/e2e/layout.spec.js` | ✅ | ✅ green |
| QLT-03 | No runtime dependencies | script | `node tools/check-deps.mjs` | ✅ | ✅ green |
| QLT-04 | Lint forbids innerHTML & co. (negative fixture fails) | lint + unit | `npx eslint .` ; `node --test test/unit/html-rules.test.mjs` | ✅ | ✅ green |
| (cross-cutting) | axe WCAG 2.2 AA, 4 combinations (theme × language) | e2e | `npx playwright test test/e2e/a11y.spec.js` | ✅ | ✅ green |
| (cross-cutting) | Keyboard path: dialog, menu, toast, switches | e2e | `npx playwright test test/e2e/keyboard.spec.js` | ✅ | ✅ green |
| (cross-cutting) | CLS < 0.1 beim Font-Swap (gemessen: 0) | e2e | `npx playwright test test/e2e/cls.spec.js` | ✅ | ✅ green |
| FND-04 | Kontrast-Gegenprobe (Drift der Kontrastpaare gegen gerenderte Pixel) | e2e | `npx playwright test test/e2e/contrast-probe.spec.js` | ✅ | ✅ green |
| FND-04 | Browser-Gegenprobe Chip-Kontrast auf allen Flächen (gerenderte Pixel, Modellabweichung <= 0,15, siehe Testkommentar) | e2e | `npx playwright test test/e2e/contrast-browser.spec.js` | ✅ | ✅ green |
| (cross-cutting) | Smoke: Server, CSP-Header, Redirect | e2e | `npx playwright test test/e2e/smoke.spec.js` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `package.json`, `eslint.config.js`, `playwright.config.js` (port 4173, `reuseExistingServer: false`)
- [x] `scripts/serve.mjs`, `tools/csp.mjs`, `tools/color.mjs`, `tools/contrast.mjs`, `tools/contrast-pairs.mjs`, `tools/check-deps.mjs`
- [x] `test/unit/*.test.mjs`, `test/fixtures/bad-innerhtml.js`, `test/e2e/helpers.js`
- [x] `npm i -D @playwright/test@1.66.1 @axe-core/playwright@4.14.1 eslint@10.17.0 @eslint/js@10.0.1 globals@17.15.1`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Real Windows High Contrast | FND-04 | Emulation ≠ real OS mode | Turn on a contrast theme in Windows, walk through the styleguide |
| 200 % zoom / reflow | FND-08 | Visual judgement | Browser zoom to 200 %, nothing is cut off |
| Screenreader announcement of toast/dialog | FND-01 | No reliable automation | NVDA: open dialog, trigger a toast |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 60s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** automatisiert grün (71 E2E + Unit), manuelle Abnahme siehe 01-10-SUMMARY.md
