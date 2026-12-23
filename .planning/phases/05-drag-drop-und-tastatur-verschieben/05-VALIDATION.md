---
phase: 5
slug: drag-drop-und-tastatur-verschieben
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-23
---

# Phase 5 — Validation Strategy

> Validierungsvertrag für Feedback-Sampling während der Ausführung.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | node:test (Unit), @playwright/test 1.66.1 (E2E, Projekt `edge`) |
| **Config file** | `playwright.config.js` (Unit ohne Config) |
| **Quick run command** | `npm run test:unit` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~90 Sekunden |

---

## Sampling Rate

- **After every task commit:** `npm run test:unit` (plus betroffene E2E-Spec)
- **After every plan wave:** `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 Sekunden (Unit), 120 Sekunden (Suite)

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 5-01-01 | 01 | 1 | BRD-04, BRD-05 | T-5-01 | ID-Validierung, nur Text in Ansagen | unit | `node --test test/unit/move-logic.test.mjs` | ❌ W0 | ⬜ pending |
| 5-02-01 | 02 | 2 | BRD-04 | T-5-02 | kein Link-Drag, kein Inline-Style | e2e | `npx playwright test test/e2e/dnd.spec.js` | ❌ W0 | ⬜ pending |
| 5-03-01 | 03 | 2 | BRD-05 | — | Fokus sichtbar, Ansagen DE/EN | e2e | `npx playwright test test/e2e/dnd-keyboard.spec.js` | ❌ W0 | ⬜ pending |
| 5-04-01 | 04 | 3 | BRD-06 | T-5-01 | Menü ohne Ziehen, Rollback bei Fehler | e2e | `npx playwright test test/e2e/move-menu.spec.js` | ❌ W0 | ⬜ pending |
| 5-05-01 | 05 | 3 | BRD-04..06 | — | axe, Kontrast, i18n-Parität, Icons | unit/e2e | `npm run test:fast && npx playwright test test/e2e/a11y.spec.js` | ✅ erweitern | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky. Task-IDs sind vorläufig, der Planer passt sie an.*

---

## Wave 0 Requirements

- [ ] `test/unit/move-logic.test.mjs` — computeTarget, stepPosition, neighborIds, Clamp (BRD-04/05)
- [ ] `test/e2e/dnd.spec.js` — Maus, Touch (CDP), Auto-Scroll, Abbruch, Rollback, reduced motion (BRD-04)
- [ ] `test/e2e/dnd-keyboard.spec.js` — Tastaturfluss, Ansagen, Fokus (BRD-05)
- [ ] `test/e2e/move-menu.spec.js` — Menü Karte und Dialog, Undo-Toast (BRD-06)
- [ ] Helper in `test/e2e/helpers.js` (Drag, Seed)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| NVDA+Firefox / VoiceOver Ansagen beim Tastatur-Verschieben | BRD-05 | Screenreader nicht automatisierbar | Karte aufnehmen, bewegen, ablegen, abbrechen; Ansagetexte hören |
| Touch-Long-Press auf echtem iOS/Android-Gerät | BRD-04 | Scroll-/Callout-Verhalten nur real prüfbar | 300 ms halten, ziehen, Spaltenwechsel per Auto-Scroll, Scrollen ohne Halten |
| Firefox/WebKit Maus- und Tastatur-DnD | BRD-04/05 | Standardlauf nur Chromium | `ALL_BROWSERS=1 npx playwright test` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
