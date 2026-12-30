---
phase: 14
slug: haertung-und-abnahme
status: complete
nyquist_compliant: true
wave_0_complete: true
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
| **Estimated runtime** | Quick ~5–20 s; einzelne Playwright-Spec 60–120 s; Full rund 60 min auf dem Entwicklungsrechner (statische E2E 17 min, Server-E2E 18 min je Lauf) plus Browser-Matrix |

Achtung: Keine zwei Playwright-Läufe gleichzeitig (feste Ports 4174/4175, `reuseExistingServer: false`), auch nicht aus parallelen Plänen einer Welle. Vor jedem Server-E2E-Lauf prüfen, dass kein verwaister `tools/e2e-server.mjs` läuft. Server-Tests ohne Docker werden übersprungen: vorher `npm run db:test:up`, mit `REQUIRE_DB=1` laufen lassen; ein Skip gilt nicht als bestanden. Browser-Projekte eines Laufs teilen sich eine Server-DB: Engines einzeln laufen lassen (`--project=<engine>`).

---

## Sampling Rate

- **After every task commit:** betroffene Unit- oder Server-Testdatei plus `npm run lint`; bei geänderten statischen Importen zusätzlich `node --test test/unit/budget.test.mjs`; bei UI-Tasks genau eine gezielte Spec.
- **After every plan wave:** `npm run test:fast` und `npm run test:e2e:server`; nach Announcer-/Dialog-Änderungen zusätzlich `npm run test:e2e`.
- **Before `/gsd:verify-work`:** D-30 (volle Suite, Wackeltest-Nachweis, `ALL_BROWSERS=1`-Lauf des Zwei-Nutzer-Specs je Engine, End-Budget, `npm run release` plus `release.test.mjs`).
- **Max feedback latency:** 60 s (Quick run); E2E-Einzelspec bis 120 s.

---

## Per-Task Verification Map

Zuordnung Anforderung/Entscheidung → Task → Befehl. Status aus dem Phasen-Gate (14-22, 2026-12-30): lint, `test:server:full` 485/485 ohne Skips, Unit 790/790, Kontrast 734 AA, Perf 1/1, statische E2E 596/596, Server-E2E dreimal 369/369, `two-users` je Engine 6/6, Release mit `release.test.mjs` 9/9.

| ID | Task ID | Verhalten | Test Type | Automated Command | File Exists | Status |
|----|---------|-----------|-----------|-------------------|-------------|--------|
| ACC-07 / D-23 | 14-03-T1, 14-03-T2 | DE/EN identische Schlüssel, kein unübersetzter Text | unit | `node --test test/unit/i18n.test.mjs` | ✅ | ✅ green |
| ACC-07 / D-23 | 14-21-T1 | Kontrast beide Themes | unit | `npm run contrast` | ✅ | ✅ green |
| ACC-07 / D-22 | 14-21-T1, 14-21-T2 | axe-Matrix (Zustände × DE/EN × Hell/Dunkel): `data-a11y`, `acc07-a11y-pages.spec.js`, `acc07-a11y-dialogs.spec.js` | e2e | `npx playwright test -c playwright.server.config.js a11y` | ✅ | ✅ green |
| D-01 bis D-03 | 14-10-T1, 14-10-T2, 14-16-T1, 14-16-T2 | Fehlerbox/Feldfehler über dem Fuß, 320×568, 375×667, 1440×900 | e2e | `npx playwright test -c playwright.server.config.js dialog-errors` | ✅ | ✅ green |
| D-04, D-05 | 14-12-T2, 14-13-T1, 14-13-T2, 14-15-T1, 14-15-T2, 14-16-T1, 14-19-T1, 14-19-T2 | Import, Task-Fuß, Boot-Fehler, Übersicht-Knopf (`hardening-ui.spec.js`) | e2e | `npx playwright test -c playwright.server.config.js hardening-ui` | ✅ | ✅ green |
| D-06 | 14-11-T1, 14-11-T2, 14-18-T1 | Ansage landet in der Live-Region des obersten Dialogs (`test/e2e/dialog-announcer.spec.js`) | e2e | `npx playwright test --project=edge dialog-announcer` | ✅ | ✅ green |
| D-07 bis D-09 | 14-01-T1, 14-01-T2, 14-22-T2 | Wackeltest stabil (Lastlauf 30/30 mit 2 Workern, dreimal volle Suite grün) | e2e | `npm run test:e2e:server` | ✅ | ✅ green |
| D-10 | 14-09-T2, 14-18-T2 | keine festen Pausen | server/e2e | `npm run test:server` | ✅ | ✅ green |
| D-11, D-12 | 14-02-T1, 14-02-T2, 14-22-T1 | Budget, Reserve ≥ 1 KB auf contacts/settings (contacts nach D-12 angehoben) | unit | `node --test test/unit/budget.test.mjs` | ✅ | ✅ green |
| D-13, D-14 | 14-05-T1, 14-05-T2 | Log-Audit (keine IP, E-Mail, Passwort, Body; 500er nur Methode/Route/Name/Code) | server | `node --test server/test/log-audit.db.test.mjs` | ✅ | ✅ green |
| D-15, D-17 | 14-08-T1, 14-08-T2 | vier Aufräumjobs, Feed-Reset nach Purge | server | `node --test server/test/purge.db.test.mjs server/test/changes.db.test.mjs` | ✅ | ✅ green |
| D-16, D-26, D-27 | 14-06-T1, 14-06-T2 | Rechtstexte (Frist, kein Schlichtungsabschnitt), zwei externe Links | unit | `node --test test/unit/legal-pages.test.mjs test/unit/html-rules.test.mjs && npm run deps` | ✅ | ✅ green |
| D-18 bis D-21 | 14-20-T1, 14-20-T2, 14-22-T2 | Zwei Nutzer, Cookie, keepalive, je Engine | e2e | `ALL_BROWSERS=1 npx playwright test -c playwright.server.config.js two-users --project=<engine>` | ✅ | ✅ green |
| D-24 | 14-04-T1, 14-04-T2, 14-05-T1, 14-09-T1, 14-17-T1, 14-17-T2 | Server-IN, Import 2000 Tasks < 5 s, Migration 0010 (`migrate-0010.db.test.mjs`) | server | `npm run test:server:full` | ✅ | ✅ green |
| D-24 | 14-11-T1, 14-11-T2, 14-12-T1, 14-12-T2, 14-13-T1, 14-14-T1, 14-14-T2, 14-15-T2, 14-16-T1 | Client-IN | unit/e2e | `npm run test:unit && npm run test:e2e:server` | ✅ | ✅ green |
| D-28, D-29 | 14-07-T1, 14-07-T2 | Hosting-Doku passt zu `scripts/htaccess.template` | unit | `node --test test/unit/csp.test.mjs test/unit/release.test.mjs` | ✅ | ✅ green |
| D-30 | 14-22-T2, 14-22-T3 | Volle Suite, Release, VALIDATION, MORNING-CHECKS | unit | `npm run release && node --test test/unit/release.test.mjs` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `server/test/log-audit.db.test.mjs` — D-13/D-14
- [x] `server/test/purge.db.test.mjs` — D-15/D-17
- [x] `test/e2e-server/two-users.spec.js` — D-19 bis D-21
- [x] axe-/Sichtbarkeits-Matrix mit gemeinsamem `scan()` in den E2E-Helfern — D-01 bis D-03, D-22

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

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 60s
- [x] `nyquist_compliant: true` set in frontmatter

Hinweis zur Latenz: Die Grenze von 60 s gilt für den Quick-Lauf; E2E-Einzelspecs dürfen länger laufen.

**Approval:** automatisiert belegt (2026-12-30); Handprüfungen offen in `.planning/MORNING-CHECKS.md`.
