---
phase: 6
slug: bersicht-erweiterungen
status: complete
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-23
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (Unit, Node ≥ 24), `@playwright/test` 1.66.1 (E2E, Projekt `edge`), `@axe-core/playwright` 4.14.1 |
| **Config file** | `playwright.config.js` (testDir `test/e2e`, webServer `scripts/serve.mjs`, Port 4173); Unit-Glob `test/unit/**/*.test.mjs` |
| **Quick run command** | `npm run test:fast` (Lint, Kontrast, Deps, Unit) bzw. `node --test test/unit/<datei>.test.mjs` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | Quick ca. 20 s, Full ca. 7 Minuten (Phase 5: 360 E2E in 6 Min) |

---

## Sampling Rate

- **After every task commit:** `node --test test/unit/<geändertes Modul>.test.mjs` und `npm run lint`
- **After every plan wave:** `npm run test:fast` plus betroffene E2E-Specs (`npx playwright test test/e2e/<spec>`)
- **Before `/gsd:verify-work`:** `npm test` vollständig grün
- **Max feedback latency:** 30 Sekunden (Unit), 120 Sekunden (einzelne E2E-Spec)

---

## Per-Task Verification Map

Task-IDs werden vom Planer vergeben; Zuordnung nach Anforderung:

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 6-xx | tbd | 1 | SUM-01, SUM-02 | T-6-XSS | Greeting/Kennzahlen DOM-frei, nur textContent | unit | `node --test test/unit/dashboard-stats.test.mjs` | ❌ W0 | ⬜ pending |
| 6-xx | tbd | 2 | SUM-03 | T-6-QRY | Kachel-Links nur feste Pfade/UUIDs | e2e | `npx playwright test test/e2e/dashboard.spec.js` | ❌ W0 | ⬜ pending |
| 6-xx | tbd | 1 | CUS-02 | — | genau eine Done-Spalte, atomar | unit | `node --test test/unit/repository-memory.test.mjs` | ✅ erweitern | ⬜ pending |
| 6-xx | tbd | 1 | CUS-03 | — | WIP weich, keine Blockade | unit | `node --test test/unit/wip-logic.test.mjs` | ❌ W0 | ⬜ pending |
| 6-xx | tbd | 3 | CUS-01 | — | Spalte löschen verschiebt Tasks, letzte Spalte geschützt | e2e | `npx playwright test test/e2e/columns.spec.js` | ❌ W0 | ⬜ pending |
| 6-xx | tbd | 1 | CUS-04 | T-6-CLR | Farbe nur Whitelist, Kontrast AA | unit/gate | `npm run contrast` | ✅ erweitern | ⬜ pending |
| 6-xx | tbd | 3 | CUS-04 | — | Label CRUD, Duplikat-Fehler, Löschbestätigung | e2e | `npx playwright test test/e2e/labels.spec.js` | ❌ W0 | ⬜ pending |
| 6-xx | tbd | 1 | FLT-01, FLT-02 | T-6-QRY | Suche normalisiert, UND/ODER, Fälligkeit | unit | `node --test test/unit/filter.test.mjs` | ❌ W0 | ⬜ pending |
| 6-xx | tbd | 3 | FLT-03 | T-6-QRY | URL-Roundtrip, ungültige Parameter verworfen, Ansage | e2e | `npx playwright test test/e2e/filter.spec.js` | ❌ W0 | ⬜ pending |
| 6-xx | tbd | 1 | CMD-02 | — | Fuzzy-Ranking, Umlaute | unit | `node --test test/unit/fuzzy.test.mjs` | ❌ W0 | ⬜ pending |
| 6-xx | tbd | 1 | CMD-03 | — | Gate: Shift erlaubt, Modifier/Eingabefeld/Overlay abgelehnt | unit | `node --test test/unit/shortcuts.test.mjs` | ❌ W0 | ⬜ pending |
| 6-xx | tbd | 4 | CMD-01, CMD-02, CMD-03 | — | Strg+K, Combobox-ARIA, Kürzel abschaltbar, Hilfe-Dialog | e2e | `npx playwright test test/e2e/palette.spec.js test/e2e/settings.spec.js` | ❌ W0 | ⬜ pending |
| 6-xx | tbd | 4 | alle | — | axe 0 Verstöße auf Dashboard, Settings, Board, Palette, Dialoge, beide Themes und Sprachen | e2e | `npx playwright test test/e2e/a11y.spec.js` | ✅ erweitern | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `test/unit/filter.test.mjs` — FLT-01/02/03 (matches, parseQuery, serializeQuery)
- [ ] `test/unit/fuzzy.test.mjs` — CMD-02
- [ ] `test/unit/dashboard-stats.test.mjs` — SUM-01/02 (greetingKey, computeStats)
- [ ] `test/unit/shortcuts.test.mjs` — CMD-03 (shouldHandle)
- [ ] `test/unit/wip-logic.test.mjs` — CUS-03
- [ ] `test/unit/repository-memory.test.mjs` — Ergänzung `setDoneColumn` (CUS-02)
- [ ] `tools/contrast-pairs.mjs` — 10 Label-Farben x 2 Themes (CUS-04)
- [ ] `test/e2e/{dashboard,columns,labels,filter,palette,settings}.spec.js` — Gerüste mit `guestBoard`-Helper
- [ ] Anpassungen bestehender Tests: `theme-init.test.mjs` (Dichte), `board.spec.js` density, `icons.spec.js`/`svg-safety.test.mjs` (neue Icons)

Framework-Installation entfällt (vorhanden).

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Palette: Combobox-Ansagen (Trefferzahl, aktive Option) | CMD-02 | Echte Screenreader-Ausgabe | NVDA+Firefox, VoiceOver+Safari: Strg/Cmd+K, tippen, Pfeile, Enter, Esc |
| Trefferzahl-Ansage beim Filtern, WIP-Überschreitung | FLT-03, CUS-03 | Live-Region-Verhalten | NVDA: Suchbegriff tippen, 500 ms warten; Karte in volle Spalte ziehen |
| Kürzel `/` und `?` auf deutscher Tastatur, Strg+K in Firefox/Safari | CMD-03 | Layout- und Browserabhängig | Echte DE-Tastatur, `ALL_BROWSERS=1 npx playwright test test/e2e/palette.spec.js` |
| Zielgrößen und Touch auf Mobilgerät (Toolbar, Chips, Farbfelder) | CUS-04, FLT-02 | Gerätehaptik | Android/iOS Hand-Check bei 320 px |
| Pille-Kontrast optisch auf Glas, beide Themes | CUS-04 | axe prüft Glas nicht (Gate deckt Berechnung) | Sichtprüfung, ergänzend `npm run contrast` |

Einträge in `.planning/MORNING-CHECKS.md` sammeln (Nachtlauf-Regel).

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30 s (Unit)
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
