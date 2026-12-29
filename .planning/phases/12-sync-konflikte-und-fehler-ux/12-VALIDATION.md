---
phase: 12
slug: sync-konflikte-und-fehler-ux
status: validated
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-29
---

# Phase 12 — Validation Strategy

> Validierungsvertrag dieser Phase: welche Tests während der Ausführung laufen und wann.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (Unit, Server-Integration), `@playwright/test` 1.66.1 (E2E lokal und Server) |
| **Config file** | `playwright.config.js` (lokal, 2 Worker), `playwright.server.config.js` (1 Worker) |
| **Quick run command** | `node --test test/unit/<datei>.test.mjs` bzw. `node --test server/test/<datei>.db.test.mjs` |
| **Full suite command** | `npm run lint && npm test && npm run db:test:up && npm run test:server:full && npm run test:e2e:server` |
| **Estimated runtime** | Quick ~5–20 s; einzelne Playwright-Spec 60–120 s; Full ~240 s |

Achtung: Playwright-Läufe dauern länger als 60 s und der Arbeitsspeicher ist knapp. Pro Task nur gezielte Dateien, nie die ganze E2E-Suite; Worker nicht erhöhen; keine zwei Playwright-Läufe parallel (auch nicht aus parallelen Plänen). Ohne Docker überspringt `npm run test:server` still. Server-Einzeltests deshalb vorher mit `npm run db:test:up` starten und die Ausgabe auf SKIP prüfen.

---

## Sampling Rate

- **After every task commit:** betroffene Unit- oder Server-Testdatei; bei UI-Tasks zusätzlich genau eine gezielte Spec (`npm run test:e2e:server -- <spec>` bzw. `npm run test:e2e -- <spec> --workers=1`).
- **After every plan wave:** `npm run lint && npm run test:unit && npm run test:server:full`
  - Ausnahme Welle 1 und 2: `test/unit/budget.test.mjs` darf in den JS-Fällen `login.html`/`signup.html` rot sein (Plan 03 vergrößert `boot-page.js`-Importe); Anhebung mit Messwert in Plan 10 Task 2. Alle übrigen Unit-Tests müssen grün sein.
- **Before `/gsd:verify-work`:** Full suite muss grün sein.
- **Max feedback latency:** 60 s (Quick run); E2E-Einzelspec bis 120 s.

---

## Per-Task Verification Map

Zuordnung von Task-ID und Anforderung zu Test (Stand: Phasenabnahme 2026-12-29, 12-13):

| Task-ID | Requirement | Verhalten | Test Type | Automated Command | File Exists | Status |
|---------|-------------|-----------|-----------|-------------------|-------------|--------|
| 12-01-T1 | SYNC-04 | Feed: Dedupe, Echo (inkl. `by` null), Reset-Grenzen, >500, 401, Anhang → Task, kein Session-Touch | server | `node --test server/test/changes.db.test.mjs` | ✅ | ✅ green |
| 12-02-T2 | SYNC-04 | Takt, Jitter, Pause, Wake, ein Request, veraltete Antwort, Backoff, Retry-After | unit | `node --test test/unit/poller.test.mjs` | ✅ | ✅ green |
| 12-10-T3 | SYNC-04 | B sieht Änderung von A ohne Reload; verborgen kein Request; Rückkehr holt sofort nach | e2e | `npm run test:e2e:server -- sync.spec.js` | ✅ | ✅ green |
| 12-10-T3 | SYNC-04 | Drag, Dialog, Tippen: nichts springt, Fokus und Scroll bleiben (auch bei verzögerter Antwort) | e2e | `npm run test:e2e:server -- sync-busy.spec.js` | ✅ | ✅ green |
| 12-02-T3 | SYNC-05 | Merge, Zählung, 15-s-Drossel, Sammelansage in einem Text | unit | `node --test test/unit/sync-logic.test.mjs` | ✅ | ✅ green |
| 12-10-T3 | SYNC-05 | Hervorhebung 2 s, genau eine Ansage, reduced motion statisch | e2e | `npm run test:e2e:server -- sync.spec.js` | ✅ | ✅ green |
| 12-12-T1, 12-12-T2 | SYNC-02 | 409 in Task-/Kontakt-/Label-/Spalten-Dialog: Eingaben bleiben, zweites Speichern überschreibt nicht still, beide Aktionen, Hinweis im Viewport (1440x900, 375x812) | e2e | `npm run test:e2e:server -- conflict.spec.js` | ✅ | ✅ green |
| 12-01-T2 | SYNC-02 | IN-02/IN-03 (Version-Pflicht, Server-Konflikte) | server | `node --test server/test/entities.db.test.mjs` | ✅ | ✅ green |
| 12-05-T1, 12-05-T2 | SYNC-02 | IN-11/IN-08 (Doppel-Submit, Sitzungsablauf) | unit | `node --test test/unit/create-once.test.mjs test/unit/session-expiry.test.mjs` | ✅ | ✅ green |
| 12-11-T3 | SYNC-06 | Banner offline/server/rate (per `page.route`), Wiederherstellung, Schalter, Tab-Sync | e2e | `npm run test:e2e:server -- sync-errors.spec.js` | ✅ | ✅ green |
| 12-13-T1 | ACC-07 (Anteil) | axe für alle neuen Zustände, 2 Themes, DE/EN; i18n-Schlüsselgleichheit; Kontrast; Budget | e2e/unit | `npm run test:e2e:server -- sync-a11y.spec.js`; `node --test test/unit/i18n.test.mjs test/unit/budget.test.mjs`; `npm run contrast` | ✅ | ✅ green |
| 12-12-T2 | Gast unverändert | keine Sync-UI, kein `/api/changes` | e2e | `npm run test:e2e -- network.spec.js --workers=1` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `test/unit/poller.test.mjs`: Takt, Pause, Backoff mit injizierter Uhr
- [x] `test/unit/sync-logic.test.mjs`: Merge, Zählung, Ansage-Drossel
- [x] `server/test/changes.db.test.mjs`: Feed-Route und Reset-/Echo-Regeln
- [x] `test/e2e-server/{sync,sync-busy,conflict,sync-errors,sync-a11y}.spec.js`
- [x] Helfer in `test/e2e-server/helpers.js`: Abruf anstoßen (`focus`-Event), Sichtbarkeit setzen (`visibilityState` plus `visibilitychange`)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Sammelansage, Konflikt-Hinweis, Banner, „Verbindung wiederhergestellt“ je genau einmal | SYNC-05, SYNC-06, SYNC-02 | Screenreader-Verhalten ist nicht automatisierbar | NVDA + Firefox und VoiceOver + Safari, zwei Browser-Sitzungen, Änderungen in A, Ansagen in B zählen; mit und ohne offenen Dialog |
| Konflikt-Hinweis mit `role="alert"` plus Fokuswechsel nicht doppelt | SYNC-02 | Screenreader-abhängig | Konflikt im Task-Dialog auslösen; bei doppelter Ansage `role="alert"` entfernen (Rückfall laut UI-SPEC) |
| Hervorhebung, Banner, sticky Hinweis, Toast im Dialog | SYNC-05, SYNC-06 | Visuelle Prüfung | Hell/Dunkel, Forced Colors, reduced motion, 320 px, 200 % Zoom |
| Nichts springt bei Drag, Tippen, offenem Dialog | SYNC-04 | Echtes Zusammenspiel zweier Nutzer | Zwei Browser parallel, in B ziehen/tippen, in A ändern |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 60s (Quick run)
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** automatisiert abgenommen (2026-12-29); Handprüfungen offen in `.planning/MORNING-CHECKS.md`, Abschnitt "Phase 12 Abnahme"
