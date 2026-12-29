---
phase: 14
slug: haertung-und-abnahme
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-30
---

# Phase 14 — Validation Strategy

> Validierungsvertrag dieser Phase: welche Tests während der Ausführung laufen und wann. Grundlage: `14-RESEARCH.md` §„Validation Architecture“.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (Unit, Server-Integration), `@playwright/test` 1.66.1 mit `@axe-core/playwright` 4.14.1 (E2E lokal und Server) |
| **Config file** | `playwright.config.js` (lokal), `playwright.server.config.js` (Server, bei `ALL_BROWSERS=1` zusätzlich Firefox/WebKit), `tools/run-server-tests.mjs` |
| **Quick run command** | `node --test test/unit/<datei>.test.mjs` bzw. PowerShell `$env:REQUIRE_DB='1'; node --test server/test/<datei>.db.test.mjs` |
| **Full suite command** | `npm run lint && npm run db:test:up && npm run test:server:full && npm test && npm run test:e2e:server && npm run release` |
| **Estimated runtime** | Quick ~5–20 s; einzelne Playwright-Spec 60–120 s; Full ~300 s plus Browser-Matrix |

Achtung: Keine zwei Playwright-Läufe gleichzeitig (feste Ports 4174/4175, `reuseExistingServer: false`), auch nicht aus parallelen Plänen einer Welle. Vor jedem Server-E2E-Lauf prüfen, dass kein verwaister `tools/e2e-server.mjs` läuft. Server-Tests ohne Docker werden übersprungen: vorher `npm run db:test:up`, mit `REQUIRE_DB=1` laufen lassen; ein Skip gilt nicht als bestanden. Browser-Projekte eines Laufs teilen sich eine Server-DB: Engines einzeln laufen lassen (`--project=<engine>`).

---

## Sampling Rate

- **After every task commit:** betroffene Unit- oder Server-Testdatei plus `npm run lint`; bei geänderten statischen Importen zusätzlich `node --test test/unit/budget.test.mjs`; bei UI-Tasks genau eine gezielte Spec.
- **After every plan wave:** `npm run test:fast` und `npm run test:e2e:server`; nach Announcer-/Dialog-Änderungen zusätzlich `npm run test:e2e`.
- **Before `/gsd:verify-work`:** D-30 (volle Suite, Wackeltest-Nachweis, `ALL_BROWSERS=1`-Lauf des Zwei-Nutzer-Specs je Engine, End-Budget, `npm run release` plus `release.test.mjs`).
- **Max feedback latency:** 60 s (Quick run); E2E-Einzelspec bis 120 s.

---

## Per-Task Verification Map

Wird vom Planer bzw. bei der Ausführung je Task ergänzt. Verbindliche Zuordnung Anforderung/Entscheidung → Befehl:

| ID | Verhalten | Test Type | Automated Command | File Exists | Status |
|----|-----------|-----------|-------------------|-------------|--------|
| ACC-07 / D-23 | DE/EN identische Schlüssel, kein unübersetzter Text | unit | `node --test test/unit/i18n.test.mjs` | ✅ (Fall neu) | ⬜ pending |
| ACC-07 / D-23 | Kontrast beide Themes | unit | `npm run contrast` | ✅ | ⬜ pending |
| ACC-07 / D-22 | axe-Matrix (Zustände × DE/EN × Hell/Dunkel) | e2e | `npx playwright test -c playwright.server.config.js a11y` | teils, ❌ W0 | ⬜ pending |
| D-01 bis D-03 | Fehlerbox/Feldfehler über dem Fuß, 320×568, 375×667, 1440×900 | e2e | `npx playwright test -c playwright.server.config.js dialog-errors` | ❌ W0 | ⬜ pending |
| D-04, D-05 | Import, Task-Fuß, Boot-Fehler, Übersicht-Knopf | e2e | `npx playwright test --project=edge` und betroffene Server-Specs | teils | ⬜ pending |
| D-06 | Ansage landet in der Live-Region des obersten Dialogs | e2e | `npx playwright test -c playwright.server.config.js sync-a11y` | Fall neu | ⬜ pending |
| D-07 bis D-09 | Wackeltest stabil | e2e | `npx playwright test -c playwright.server.config.js -g "laufender Datenanfrage" --repeat-each 30 --workers=4`, danach 3× `npm run test:e2e:server` | ✅ | ⬜ pending |
| D-10 | keine festen Pausen | server/e2e | `npm run test:server`; keine `waitForTimeout` in `test/e2e-server/sync*.spec.js` für Negativaussagen | ✅ | ⬜ pending |
| D-11, D-12 | Budget, Reserve ≥ 1 KB auf contacts/settings | unit | `node --test test/unit/budget.test.mjs` | ✅ | ⬜ pending |
| D-13, D-14 | Log-Audit (keine IP, E-Mail, Passwort, Body; 500er nur Methode/Route/Name/Code) | server | `node --test server/test/log-audit.db.test.mjs` | ❌ W0 | ⬜ pending |
| D-15, D-17 | vier Aufräumjobs, Feed-Reset nach Purge | server | `node --test server/test/purge.db.test.mjs server/test/changes.db.test.mjs` | teils, ❌ W0 | ⬜ pending |
| D-16, D-26, D-27 | Rechtstexte (Frist, kein Schlichtungsabschnitt), zwei externe Links | unit | `node --test test/unit/legal-pages.test.mjs test/unit/html-rules.test.mjs && npm run deps` | ✅ (anpassen) | ⬜ pending |
| D-18 bis D-21 | Zwei Nutzer, Cookie, keepalive, je Engine | e2e | `ALL_BROWSERS=1 npx playwright test -c playwright.server.config.js two-users --project=<edge|firefox|webkit>` | ❌ W0 | ⬜ pending |
| D-24 | Server-IN, Import 2000 Tasks < 5 s, Migration 0010 | server | `npm run test:server` | ✅ (Fälle neu) | ⬜ pending |
| D-24 | Client-IN | unit/e2e | `npm run test:unit`, betroffene Server-Specs | teils | ⬜ pending |
| D-28, D-29 | Hosting-Doku passt zu `scripts/htaccess.template` | unit | `node --test test/unit/csp.test.mjs test/unit/release.test.mjs` | ✅ (Fall neu) | ⬜ pending |
| D-30 | Release | unit | `npm run release && node --test test/unit/release.test.mjs` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `server/test/log-audit.db.test.mjs` — D-13/D-14
- [ ] `server/test/purge.db.test.mjs` — D-15/D-17
- [ ] `test/e2e-server/two-users.spec.js` — D-19 bis D-21
- [ ] axe-/Sichtbarkeits-Matrix mit gemeinsamem `scan()` in den E2E-Helfern — D-01 bis D-03, D-22

Framework-Installation: keine (vorhandene Infrastruktur).

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Ansagen von Fehlerbox, Import-Ergebnis, Konflikt-Hinweis mit echtem Screenreader | ACC-07 | axe/Playwright prüfen keine echte Sprachausgabe | NVDA + Firefox, VoiceOver + Safari: jeweils genau eine Ansage |
| Cookie- und Blob-Verhalten in echtem Safari (macOS/iOS) | ACC-07 / D-20 | Playwright-WebKit unter Windows ist kein echtes Safari | Zwei-Nutzer-Durchlauf auf echtem Gerät |
| Juristische Bestätigung Barrierefreiheitserklärung ohne Schlichtungsabschnitt, Löschfrist Änderungsprotokoll | D-16, D-27 | Rechtsfrage | siehe `.planning/MORNING-CHECKS.md` |
| Header nach dem Deploy (`curl -I`) | D-28 | Live-Hosting | Prüfliste in `docs/deploy-allinkl.md` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
