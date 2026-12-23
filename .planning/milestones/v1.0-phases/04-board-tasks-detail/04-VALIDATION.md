---
phase: 4
slug: board-tasks-detail
status: complete
nyquist_compliant: true
wave_0_complete: false
created: 2026-12-23
---

# Phase 4 — Validation Strategy

> Validierungsvertrag pro Phase: legt fest, wann während der Ausführung welche Tests laufen.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (Unit) + `@playwright/test` + `@axe-core/playwright` (Chromium/Edge standardmäßig, Firefox/WebKit mit `ALL_BROWSERS=1`) |
| **Config file** | `playwright.config.js` (webServer `node scripts/serve.mjs`, Port 4173), Unit-Specs `test/unit/*.test.mjs` |
| **Quick run command** | `npm run test:fast` (lint, contrast, deps, unit) |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~60 Sekunden (schnell), ~300 Sekunden (komplett) |

---

## Sampling Rate

- **Nach jedem Task-Commit:** `npm run test:unit` plus gezielte Datei
- **Nach jeder Plan-Welle:** `npm run test:fast` plus betroffene E2E-Specs in Chromium
- **Vor `/gsd:verify-work`:** `npm test` grün, einmalig `ALL_BROWSERS=1` (WebKit für Anhänge best effort, kein Gate), plus manuelle Prüfungen unten
- **Max feedback latency:** 60 Sekunden

---

## Per-Task Verification Map

| Req | Verhalten | Testtyp | Automated Command | File Exists | Status |
|-----|-----------|---------|-------------------|-------------|--------|
| BRD-03 | `dueStatus` Grenzfälle (Mitternacht, DST, ±1/2/3 Tage) | unit | `node --test test/unit/due.test.mjs` | ❌ W0 | ⬜ pending |
| BRD-02 | `subtaskProgress`, Avatar-Überlauf (max. 3, +n), Beschreibungskürzung | unit | `node --test test/unit/board-render-logic.test.mjs` | ❌ W0 | ⬜ pending |
| BRD-01, BRD-08 | 4 Spalten, Leerzustand, Struktur `ul.cards[data-column-id]>li[data-task-id]` | e2e | `npx playwright test test/e2e/board.spec.js` | ❌ W0 | ⬜ pending |
| BRD-07 | Quick-Add mehrfach, leerer Titel Fehler, Ansage | e2e | `npx playwright test test/e2e/board.spec.js -g quick` | ❌ W0 | ⬜ pending |
| BRD-09 | Dichte-Umschalter, Persistenz `join.density` | e2e | `npx playwright test test/e2e/board.spec.js -g density` | ❌ W0 | ⬜ pending |
| TSK-01, TSK-04 | Anlegen/Bearbeiten aller Felder, Validierung, Dirty-Hinweis | e2e | `npx playwright test test/e2e/task-dialog.spec.js` | ❌ W0 | ⬜ pending |
| TSK-02 | EXIF/GPS entfernt, max. 2000 px, Limits, Fehlerarten | unit + e2e | `node --test test/unit/image-pipeline.test.mjs`; `npx playwright test test/e2e/attachments.spec.js` | ❌ W0 | ⬜ pending |
| TSK-03 | Detail, Subtask abhaken, Lightbox (Pfeile, Esc, Fokusrückgabe), Download | e2e | `npx playwright test test/e2e/task-dialog.spec.js -g lightbox` | ❌ W0 | ⬜ pending |
| TSK-05 | Delete-Queue: Undo, Commit bei neuer Löschung und `pagehide`, Toast-`onClose` | unit (Memory-Repo) + e2e | `node --test test/unit/delete-queue.test.mjs` | ❌ W0 | ⬜ pending |
| TSK-06 | Archivieren, Wiederherstellen, endgültig löschen, „Alle Erledigten“ | unit + e2e | `node --test test/unit/archive.test.mjs` | ❌ W0 | ⬜ pending |
| TSK-07 | Fokusfalle, Esc, inert, Fokusrückgabe, Deep-Link und Zurück | e2e | `npx playwright test test/e2e/task-dialog.spec.js -g focus` | ❌ W0 | ⬜ pending |
| D-08 | `ensureDefaultLabels` idempotent, Demo nicht doppelt | unit | `node --test test/unit/default-labels.test.mjs` | ❌ W0 | ⬜ pending |
| Allgemein | i18n-Parität, CSP-Meta (`blob:`), SVG-Sicherheit (8 neue Icons), keine Inline-Styles/Hex, Kontrastpaare | unit/script | `node --test test/unit/i18n.test.mjs test/unit/csp.test.mjs test/unit/svg-safety.test.mjs test/unit/css-rules.test.mjs`; `npm run contrast` | ✅ erweitern | ⬜ pending |
| A11y | axe auf Board (Standard, Quick-Add, kompakt, leer), Dialoge, Lightbox, Archiv, hell/dunkel, DE/EN, 320/1280 px | e2e | `npx playwright test test/e2e/a11y.spec.js` | ✅ erweitern | ⬜ pending |
| Netz/CSP | keine Fremd-Requests, `blob:` als lokal, keine CSP-Verletzung | e2e | `npx playwright test test/e2e/network.spec.js` | ✅ erweitern | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `test/unit/due.test.mjs`, `board-render-logic.test.mjs`, `delete-queue.test.mjs`, `archive.test.mjs`, `default-labels.test.mjs`, `image-pipeline.test.mjs` als Skelette
- [ ] `test/fixtures/make-jpeg-exif.mjs`: Byte-Fixture-Helfer (JPEG mit APP1/Exif/GPS, keine Binärdatei einchecken)
- [ ] `test/e2e/board.spec.js`, `task-dialog.spec.js`, `attachments.spec.js` plus Helfer in `test/e2e/helpers.js` (Gast-Login, Seed, `blob:` nicht als fremd werten)
- [ ] `tools/contrast-pairs.mjs`: neue Paare (Prioritäts-/Fälligkeits-Badges auf Tint, Spalte, Karte, Progress)
- [ ] `svg-safety`-Abdeckung für 8 neue Icons über `scripts/build-icons.mjs`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Screenreader (NVDA + Firefox, VoiceOver): Quick-Add-Ansage, Dialoge, Lightbox, Undo-Toast | BRD-07, TSK-03, TSK-05, TSK-07 | Ansageverhalten nicht automatisierbar | Task anlegen, bearbeiten, löschen und Undo mit Screenreader durchgehen |
| Echtes Safari: Canvas-WebP-Export (PNG/JPEG-Fallback), Blob-Persistenz in IndexedDB | TSK-02 | Playwright-WebKit ist kein echtes Safari | Bild anhängen, speichern, neu laden, Typ (webp/jpeg) und Anzeige prüfen; in MORNING-CHECKS ergänzen |
| 200 % Zoom und Reflow bei 320 px, Scroll-Snap-Spalten, Fokus nicht verdeckt | BRD-01, TSK-07 | Subjektive Lesbarkeit und Verdeckung | Board und Dialoge zoomen, Tab durch Spalten, kein horizontales Scrollen der Seite |
| Download eines Anhangs unter CSP | TSK-03 | `<a download>` auf Blob-URL browserabhängig | Download in Chromium und Firefox auslösen, Dateiname prüfen |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
