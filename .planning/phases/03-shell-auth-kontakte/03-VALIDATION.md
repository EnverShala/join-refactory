---
phase: 3
slug: shell-auth-kontakte
status: complete
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-22
---

# Phase 3 — Validation Strategy

> Validierungsvertrag pro Phase: legt fest, wann während der Ausführung welche Tests laufen.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (Unit/Contract) + `@playwright/test` 1.66.1 + `@axe-core/playwright` 4.14.1 (Edge standardmäßig, Firefox/WebKit mit `ALL_BROWSERS=1`) |
| **Config file** | `playwright.config.js` (webServer `node scripts/serve.mjs`, Port 4173), Unit-Glob im Script `test:unit` in `package.json` |
| **Quick run command** | `npm run test:fast` (lint, contrast, deps, unit) |
| **Full suite command** | `npm test` (inklusive `playwright test`) |
| **Estimated runtime** | ~60 Sekunden (schnell), ~240 Sekunden (komplett) |

---

## Sampling Rate

- **Nach jedem Task-Commit:** `npm run test:fast`
- **Nach jeder Plan-Welle:** `npm test`
- **Vor `/gsd:verify-work`:** Gesamte Suite grün, zusätzlich die manuellen Prüfungen unten
- **Max feedback latency:** 60 Sekunden

---

## Per-Task Verification Map

| Req | Verhalten | Testtyp | Automated Command | File Exists | Status |
|-----|-----------|---------|-------------------|-------------|--------|
| AUTH-06 | PBKDF2: gleiches Passwort und Salt gleicher Hash, anderer Salt anderer Hash, kein Klartext im Record | unit | `node --test test/unit/auth-password.test.mjs` | ❌ W0 | ⬜ pending |
| AUTH-01, AUTH-06 | `signUp` legt Konto an, doppelte E-Mail (Groß-/Kleinschreibung) liefert `EMAIL_TAKEN`, Standardspalten und Self-Kontakt entstehen | unit (Memory-Registry, Memory-Repo) | `node --test test/unit/auth-gateway.test.mjs` | ❌ W0 | ⬜ pending |
| AUTH-02 | `logIn` richtig/falsch/unbekannt: gleicher Fehlercode, `remember` wählt Storage | unit | `node --test test/unit/auth-gateway.test.mjs` | ❌ W0 | ⬜ pending |
| D-05 | Session lesen/schreiben, Whitelist, `safeNext` (`//evil`, `/\evil`, `https://x`, `javascript:`) | unit | `node --test test/unit/auth-session.test.mjs` | ❌ W0 | ⬜ pending |
| CON-01 | `groupContacts`: Ä/Ö/Ü/ß, Ziffern/Emoji nach `#`, Sortierung, leere Namen | unit | `node --test test/unit/contacts-group.test.mjs` | ❌ W0 | ⬜ pending |
| D-10 | `hueFor` deterministisch, Bereich 1..6, grob gleichmäßige Verteilung | unit | `node --test test/unit/avatar.test.mjs` | ❌ W0 | ⬜ pending |
| CON-03, CON-04 | `delete` entfernt Zuweisung, `restoreDeleted` stellt Kontakt und Zuweisung wieder her, Self-Kontakt-Löschen verweigert | unit (Memory-Repo) | `node --test test/unit/contacts-undo.test.mjs` | ❌ W0 | ⬜ pending |
| AUTH-03 | Demo-Seed: 12 Tasks, 6 Kontakte, 4 Spalten, DE/EN strukturgleich, zweiter Aufruf ändert nichts | unit | `node --test test/unit/demo-seed.test.mjs` | ❌ W0 | ⬜ pending |
| NAV-01, NAV-03 | Shell-Drift-Test, genau ein `aria-current` je Seite, Skip-Link, eindeutige Seitentitel | unit | `node --test test/unit/shell-markup.test.mjs` | ❌ W0 | ⬜ pending |
| NAV-02..04, AUTH-01..05 | Login, Signup, Gast, Logout, Guard, Deep-Link, Tastaturfluss | e2e | `npx playwright test test/e2e/auth.spec.js` | ❌ W0 | ⬜ pending |
| CON-01..04 | Kontaktseite: anlegen, bearbeiten, löschen, Undo, Mobile und Desktop | e2e | `npx playwright test test/e2e/contacts.spec.js` | ❌ W0 | ⬜ pending |
| A11y | axe WCAG 2.2 AA auf allen Seiten, dark/light, DE/EN, 320 und 1280 px, Dialog offen | e2e | `npx playwright test test/e2e/a11y.spec.js` | ✅ erweitern | ⬜ pending |
| Kontrast | neue Farbpaare (Gruppenkopf, Avatar, Nav) | script | `npm run contrast` | ✅ Paare ergänzen | ⬜ pending |
| i18n | Schlüsselparität, `data-i18n`-Keys existieren | unit | `node --test test/unit/i18n.test.mjs test/unit/html-rules.test.mjs` | ✅ | ⬜ pending |
| Server | neue Routen 200/301/404 | unit | `node --test test/unit/serve.test.mjs` | ✅ erweitern | ⬜ pending |
| Netz/CSP | keine Fremd-Requests, keine CSP-Verletzung | e2e | `npx playwright test test/e2e/network.spec.js` | ✅ erweitern | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Alle ❌-Testdateien oben als lauffähige Skelette
- [ ] `test/e2e/helpers.js`: `loginAsGuest(page)`, `signUp(page, ...)`; prüfen, ob `gotoClean` IndexedDB `join-*` und beide Storages leert
- [ ] `scripts/serve.mjs`-Allowlist erweitern und alle 10 Seiten als Skelette anlegen (Playwright braucht sie)
- [ ] Test-Hook für PBKDF2-Iterationen (Konstante überschreibbar, Standard 600 000, ein Test prüft den Defaultwert)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Screenreader (NVDA + Firefox, VoiceOver): Fehlerzusammenfassung, Seitenwechsel-Ansage, Liste/Detail | AUTH-05, NAV-02, CON-01 | Ansageverhalten nicht automatisierbar | Formular mit Fehlern absenden, Nav-Wechsel und Kontaktauswahl mit Screenreader durchgehen |
| 200 % Zoom und Reflow bei 320 px | NAV-01 | Subjektive Lesbarkeit und Verdeckung | Alle Seiten zoomen, kein horizontales Scrollen, Fokus nicht verdeckt |
| Echter Passwort-Manager | AUTH-02 | Autofill-Verhalten browserabhängig | Signup und Login mit Browser-Passwortmanager prüfen |
| Echtes Safari (IndexedDB, Web Locks, bfcache) | AUTH-03, AUTH-04 | Playwright-WebKit unter Windows ist kein echtes Safari | Gast-Login, Logout und Zurück-Taste auf Mac/iOS prüfen |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
