---
phase: 7
slug: rechtliches-datenhoheit-h-rtung
status: complete
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-23
---

# Phase 7 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (Unit, Node >= 24), `@playwright/test` 1.66.1 (E2E, Projekt `edge`, optional `firefox`/`webkit`; neues Projekt `perf`), `@axe-core/playwright` 4.14.1, `lighthouse` 13.9.1 (Skript) |
| **Config file** | `playwright.config.js` (testDir `test/e2e`, webServer `scripts/serve.mjs`, Port 4173); Unit-Glob `test/unit/**/*.test.mjs` |
| **Quick run command** | `npm run test:fast` bzw. `node --test test/unit/<datei>.test.mjs` |
| **Full suite command** | `npm test` (Lint, Kontrast, Deps, Unit, E2E ohne perf, danach `test:perf`) |
| **Estimated runtime** | Quick ca. 25 s, E2E ca. 8 Minuten, Perf ca. 2 Minuten, Lighthouse ca. 4 Minuten (separat) |

---

## Sampling Rate

- **After every task commit:** `node --test test/unit/<geändertes Modul>.test.mjs` und `npm run lint`
- **After every plan wave:** `npm run test:fast` plus betroffene E2E-Specs (`npx playwright test test/e2e/<spec>`)
- **Before `/gsd:verify-work`:** `npm test` grün, `npm run lighthouse` erfüllt Zielwerte, einmal `ALL_BROWSERS=1` auf den Phase-7-Specs
- **Max feedback latency:** 30 Sekunden (Unit), 120 Sekunden (einzelne E2E-Spec)

---

## Per-Task Verification Map

Task-IDs vergibt der Planer; Zuordnung nach Anforderung:

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 07-xx | tbd | 1 | DAT-02 | T-07-xss | Export ohne Hash/Session/Konto-Identität | unit | `node --test test/unit/export.test.mjs` | ❌ W0 | ⬜ pending |
| 07-xx | tbd | 1 | DAT-04 | T-07-input | Importdatei strikt validiert (Version, Struktur, Graph, Anhänge, Größe) | unit | `node --test test/unit/export.test.mjs` | ❌ W0 | ⬜ pending |
| 07-xx | tbd | 1 | DAT-04 | T-07-atomic | Fehler im Ersetzen lässt alten Stand unverändert | unit | `node --test test/unit/replace-all.test.mjs` | ❌ W0 | ⬜ pending |
| 07-xx | tbd | 1 | DAT-03 | T-07-orphan | `clearAll` und `deleteAccount` (Reihenfolge DB -> Registry -> Session) | unit | `node --test test/unit/replace-all.test.mjs test/unit/auth-gateway.test.mjs` | ❌ W0 / ✅ | ⬜ pending |
| 07-xx | tbd | 2 | DAT-02/03/04 | T-07-confirm | Bestätigungsschritte, Fokus, Download, Round-Trip | e2e | `npx playwright test test/e2e/data.spec.js` | ❌ W0 | ⬜ pending |
| 07-xx | tbd | 1 | LEG-01 | — | Statische Seiten ohne JS lesbar, `lang` fest, CSP-Meta | unit + e2e | `node --test test/unit/legal-pages.test.mjs`; `npx playwright test test/e2e/legal.spec.js` | ❌ W0 | ⬜ pending |
| 07-xx | tbd | 1 | LEG-01 | — | Sprachwahl `/imprint`, Header, `ALLOW`, `theme-init` lässt `lang` stehen | unit | `node --test test/unit/serve.test.mjs test/unit/theme-init.test.mjs` | ✅ (erweitern) | ⬜ pending |
| 07-xx | tbd | 2 | LEG-02 | — | Erklärung mit Feedback, Schlichtung, Audit-Abschnitt, Platzhalter | unit | `node --test test/unit/legal-pages.test.mjs` | ❌ W0 | ⬜ pending |
| 07-xx | tbd | 2 | LEG-03 | — | Hilfe mit neun Themen je Sprache | unit | `node --test test/unit/legal-pages.test.mjs` | ❌ W0 | ⬜ pending |
| 07-xx | tbd | 3 | LEG-04 | — | axe 0 Verstöße: alle Seiten, Themes, Sprachen, 320/1280, offene Dialoge | e2e | `npx playwright test test/e2e/a11y.spec.js` | ✅ (erweitern) | ⬜ pending |
| 07-xx | tbd | 3 | LEG-04 | — | Kontrast neuer Paare AA | unit | `npm run contrast` | ✅ (erweitern) | ⬜ pending |
| 07-xx | tbd | 3 | QLT-01 | — | Lighthouse Performance >= 95, Accessibility 100 je View (Median 3) | script | `npm run lighthouse` | ❌ W0 | ⬜ pending |
| 07-xx | tbd | 3 | QLT-01 | — | Byte-Budget (gzip) JS/CSS je Seite | unit | `node --test test/unit/budget.test.mjs` | ❌ W0 | ⬜ pending |
| 07-xx | tbd | 3 | QLT-02 | — | Verschieben, Dialog öffnen, Filtern bei 200 Tasks < 200 ms | e2e (perf) | `npx playwright test --project=perf` | ❌ W0 | ⬜ pending |
| 07-xx | tbd | 3 | (D-09) | T-07-hdr | CSP/Header unverändert streng, Doku-Drift-Test, kein Fremd-Origin | unit + e2e | `node --test test/unit/csp.test.mjs test/unit/serve.test.mjs`; `npx playwright test test/e2e/network.spec.js` | ✅ (erweitern) | ⬜ pending |
| 07-xx | tbd | 3 | (Cross-Browser) | — | Phase-7-Specs in Firefox/WebKit | e2e | `ALL_BROWSERS=1 npx playwright test test/e2e/legal.spec.js test/e2e/data.spec.js test/e2e/settings.spec.js --workers=3` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `test/unit/export.test.mjs` — DAT-02, DAT-04 (Format, Migration per injizierter Kette, Fehlerfälle)
- [ ] `test/unit/replace-all.test.mjs` — DAT-03, DAT-04 (Atomarität, `clearAll`, Re-Seed)
- [ ] `test/unit/legal-pages.test.mjs` — LEG-01..03 (Struktur, DE/EN-Parität der Überschriften und Anker, Platzhalterliste)
- [ ] `test/unit/budget.test.mjs` — QLT-01 (Byte-Budget)
- [ ] `test/fixtures/make-export.mjs` — Generator (200 Tasks, Anhänge) für Unit, Import-E2E, Perf-Seeding
- [ ] `test/e2e/legal.spec.js`, `test/e2e/data.spec.js`, `test/e2e/perf-inp.spec.js`
- [ ] `tools/lighthouse-audit.mjs`, `package.json`-Skripte, `lighthouse` als devDependency (`DEV_ALLOW`), `playwright.config.js` (Projekt `perf`, `retries: 1`, `failOnFlakyTests`)
- [ ] Anpassungen `html-rules`, `shell-markup`, `serve`, `theme-init`, `check-deps`-Tests

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| NVDA + Firefox, VoiceOver + Safari auf allen Views und Dialogen (Import, Löschen) | LEG-04 | Screenreader nicht automatisierbar (D-08) | MORNING-CHECKS: Rundgang, Ansagen Export/Import/Löschen, Fokus nach Dialogen |
| 200 % Zoom, Reflow 320 px, vollständiger Tastaturdurchlauf | LEG-04 | echte Browser-Bedienung | MORNING-CHECKS |
| Rechtstexte ausfüllen und juristisch prüfen | LEG-01, LEG-02 | Rechtsprüfung | Platzhalter per `node tools/check-placeholders.mjs` auflisten und ausfüllen |
| Export/Import mit Anhängen in echtem Safari (Mac/iOS) | DAT-02, DAT-04 | Playwright-WebKit (Windows) speichert keine Blobs | Round-Trip mit Bild-Anhang prüfen |
| Lighthouse auf ruhigem Rechner wiederholen | QLT-01 | Messrauschen unter Last | `npm run lighthouse` ohne parallele Last, Ergebnis eintragen |
| Barrierefreiheitserklärung: Ergebnis des manuellen Tests eintragen | LEG-02 | hängt an manueller Prüfung | Platzhalter `[ERGEBNIS DES MANUELLEN TESTS]` ersetzen |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30 s (Unit)
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
