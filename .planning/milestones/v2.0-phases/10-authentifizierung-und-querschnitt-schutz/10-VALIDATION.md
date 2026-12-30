---
phase: 10
slug: authentifizierung-und-querschnitt-schutz
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-25
---

# Phase 10 — Validation Strategy

> Per-phase validation contract. Details und Testdatei-Zuordnung: `10-RESEARCH.md` Abschnitt „Validation Architecture“.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (Server, Unit), Playwright 1.66.1 (E2E, Edge) |
| **Config file** | `tools/run-server-tests.mjs`, `playwright.config.js`, neu `playwright.server.config.js` |
| **Quick run command** | `npm run test:server` |
| **Full suite command** | `npm run db:test:up && npm run test:server:full && npm run test:unit && npm run test:e2e && npx playwright test -c playwright.server.config.js` |
| **Estimated runtime** | Server ~20 s, Unit ~10 s, E2E mehrere Minuten |

## Sampling Rate

- **After every task commit:** `npm run test:server` plus betroffene Testdatei, `npm run lint`
- **After every plan wave:** `npm run test:fast` mit `REQUIRE_DB=1`
- **Before `/gsd:verify-work`:** Vollsuite inklusive Server-E2E grün
- **Max feedback latency:** 60 Sekunden (ohne E2E)

## Per-Task Verification Map

| Req | Behavior | Automated Command | File Exists | Status |
|-----|----------|-------------------|-------------|--------|
| AUTH-07 | Signup je Modus, Code falsch 403, Duplikat 409 | `cd server && node --test test/auth/signup.db.test.mjs` | ❌ W0 | ⬜ |
| AUTH-08/09 | Cookie-Flags, neue Sitzung je Login, Logout → 401 | `cd server && node --test test/auth/session.db.test.mjs test/auth/cookie.test.mjs` | ❌ W0 | ⬜ |
| AUTH-10 | PHC-Hash, Fallback, Token nur als Hash | `cd server && node --test test/auth/password.test.mjs` | ❌ W0 | ⬜ |
| AUTH-11 | Gleiche Antwort, Dummy-Verify, 429 + Retry-After | `cd server && node --test test/auth/rate-limit.test.mjs test/auth/login.db.test.mjs` | ❌ W0 | ⬜ |
| AUTH-12 | Routen-Iteration 401, CSRF-Matrix 403, 415/413 | `cd server && node --test test/auth/default-deny.test.mjs test/auth/csrf.test.mjs` | ❌ W0 | ⬜ |
| AUTH-13 | Passwortwechsel beendet andere Sitzungen | `cd server && node --test test/auth/password-change.db.test.mjs` | ❌ W0 | ⬜ |
| AUTH-15 | Stärke-Modul, i18n-Parität | `npm run test:unit` | ❌ W0 | ⬜ |
| UI | Servermodus-Erkennung, Signup je Modus, Passwort ändern, axe | `npm run test:e2e`; `npx playwright test -c playwright.server.config.js` | ❌ W0 | ⬜ |
| AUTH-11 (CR-01, WR-02, WR-05) | Gap 10-07: reserve/release, Buckets, Verdrängung, acquire, /64 | `cd server && node --test test/auth/rate-limit.test.mjs` | ✅ | ✅ |
| AUTH-11 (CR-01) | Gap 10-08: Parallelität, In-flight-Grenze, BUSY | `cd server && node --test test/auth/rate-limit-concurrency.test.mjs` | ✅ | ✅ |
| AUTH-08/12 | Gap 10-09: Cookie-Max-Age aus Konfiguration, Health ohne Session-Lookup | `cd server && node --test test/auth/cookie.test.mjs test/auth/health-session.test.mjs` | ✅ | ✅ |
| AUTH-09 (CR-02, WR-03, CR-03-Absicherung) | Gap 10-10: Fehlerabbildung, logOut, deleteAccount | `node --test test/unit/http-gateway.test.mjs` | ✅ | ✅ |
| AUTH-08 (WR-04, IN-06) | Gap 10-12: Marker mit mode, Probe transient | `node --test test/unit/auth-session.test.mjs test/unit/http-gateway.test.mjs` | ✅ | ✅ |
| UI (CR-02, CR-03, WR-04) | Gap 10-13: Ende-zu-Ende gegen echten Server (`test/e2e-server/auth-server.spec.js`); Gap 10-11 (Fehlertexte) ohne neue Testdatei | `npm run db:test:up && npm run test:e2e:server` | ✅ | ✅ |

## Wave 0 Requirements

- [ ] `server/test/auth/*`, `server/test/helpers/auth.mjs`
- [ ] `test/unit/strength.test.mjs`, `test/unit/http-gateway.test.mjs`
- [ ] `playwright.server.config.js`, `tools/e2e-server.mjs`, `test/e2e-server/*.spec.js`

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| `Secure`-/`__Host-`-Cookie hinter echtem HTTPS | AUTH-08 | braucht Produktiv-Host | Nach Deploy auf join.enver-shala.de DevTools → Cookies prüfen |
| Screenreader-Ansage Stärke-Hinweis | AUTH-15 | Ausgabe nur mit AT prüfbar | NVDA+Firefox: Passwort tippen, höfliche Ansage |

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
