---
phase: 13
slug: konto-team-identitaet-und-datenhoheit
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-29
---

# Phase 13 — Validation Strategy

> Validierungsvertrag dieser Phase: welche Tests während der Ausführung laufen und wann. Grundlage: `13-RESEARCH.md` §„Validation Architecture“.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (Unit, Server-Integration), `@playwright/test` 1.66.1 mit `@axe-core/playwright` 4.14.1 (E2E lokal und Server) |
| **Config file** | `playwright.config.js` (lokal), `playwright.server.config.js` (1 Worker), `tools/run-server-tests.mjs` |
| **Quick run command** | `node --test test/unit/<datei>.test.mjs` bzw. PowerShell `$env:REQUIRE_DB='1'; node --test server/test/<datei>.db.test.mjs` |
| **Full suite command** | `npm run lint && npm run db:test:up && npm run test:server:full && npm test && npm run test:e2e:server && npm run release` |
| **Estimated runtime** | Quick ~5–20 s; einzelne Playwright-Spec 60–120 s; Full ~300 s |

Achtung: Arbeitsspeicher knapp. Pro Task nur gezielte Dateien, nie die ganze E2E-Suite; keine zwei Playwright-Läufe parallel (auch nicht aus parallelen Plänen einer Welle). Server-Tests ohne Docker werden übersprungen: vorher `npm run db:test:up`, mit `REQUIRE_DB=1` laufen lassen, ein Skip gilt nicht als bestanden.

---

## Sampling Rate

- **After every task commit:** betroffene Unit- oder Server-Testdatei plus `npm run lint`; bei neuen statischen Importen zusätzlich `node --test test/unit/budget.test.mjs` (Reserve: board 394 B, contacts 830 B, settings 1247 B); bei UI-Tasks genau eine gezielte Spec.
- **After every plan wave:** `npm run lint && npm run test:fast && npm run test:server:full`, höchstens eine Playwright-Datei bzw. -Suite je Welle.
- **Before `/gsd:verify-work`:** Full suite inklusive `npm run release` (keine Platzhalter, Release-Tests grün).
- **Max feedback latency:** 60 s (Quick run); E2E-Einzelspec bis 120 s.

---

## Per-Task Verification Map

Wird vom Planner pro Task über `<automated>`-Befehle festgelegt. Anforderungs-Zuordnung (aus RESEARCH):

| Requirement | Behavior | Test Type | Automated Command | File Exists |
|-------------|----------|-----------|-------------------|-------------|
| ACC-01 | Migration 0009 verknüpft Bestandskonten ohne E-Mail-Übernahme | server DB | `node --test server/test/migrate-account-contact.db.test.mjs` | ❌ W0 |
| ACC-01 | Signup-Tx, `contactId`, `change_log`, PATCH me, 409 `CONTACT_LINKED` | server DB | `node --test server/test/account-contact.db.test.mjs` | ❌ W0 |
| ACC-01 | `selfContactId(repo, account)`, Wire-Codes | unit | `node --test test/unit/self-contact.test.mjs test/unit/wire.test.mjs` | teils ❌ W0 |
| ACC-01 | „(Du)“ je Nutzer, kein Löschen bei verknüpften | E2E Server | `npm run test:e2e:server -- account.spec.js` | ❌ W0 |
| ACC-02 | Merge-Regeln (Remap, Namen, Positionen, Self) | unit | `node --test test/unit/import-merge.test.mjs` | ❌ W0 |
| ACC-02 | Tx, Rollback, Duplikat-`importId`, Limits, SVG, Body-Limit, CSRF, 401 | server DB | `node --test server/test/import.db.test.mjs` | ❌ W0 |
| ACC-02 | Vorschau, Bestätigen, Statusmeldung, zweiter Nutzer sieht Daten | E2E Server | `npm run test:e2e:server -- data-server.spec.js` | ❌ W0 |
| ACC-03 | `exportSnapshot` mit Bytes; Roundtrip | unit + server DB | `node --test test/unit/http-repository.test.mjs` und `server/test/import.db.test.mjs` | ändern / ❌ W0 |
| ACC-03 | Server-Export: „Letzter Export“ pro Konto gezeichnet und aktualisiert; Dashboard-Erinnerung auch im Server-Modus (sichtbar ohne Export, ausgeblendet danach), D-06 | E2E Server + E2E lokal | `npm run test:e2e:server -- data-server.spec.js`, `npx playwright test --project=edge dashboard.spec.js` | ❌ W0 / vorhanden |
| ACC-03 | Rückweg: Server-Export → Ersetzen-Import in leeres lokales Gast-Board, gleiche Inhalte | E2E Server | `npm run test:e2e:server -- data-server.spec.js` | ❌ W0 |
| ACC-04 | Passwort, Kaskade, Zuweisungen, Undo-Bereinigung, Sitzungen, Limit | server DB | `node --test server/test/account-delete.db.test.mjs` | ❌ W0 |
| ACC-04 | Dialog, Feldfehler ohne Abmelden, lokales Aufräumen, Flash | E2E Server | `npm run test:e2e:server -- account.spec.js` | ❌ W0 |
| ACC-05 | Keine Massenlösch-/Ersetzen-Route; keine Elemente im DOM; lokaler Modus unverändert | server DB + E2E | `server/test/import.db.test.mjs`, `data-server.spec.js`, `npx playwright test --project=edge settings-daten.spec.js data.spec.js` | ❌ W0 / vorhanden |
| ACC-06 | Struktur, Ids, keine Platzhalter, Release | unit | `node --test test/unit/legal-pages.test.mjs test/unit/release.test.mjs test/unit/placeholders.test.mjs test/unit/html-rules.test.mjs` | vorhanden, ändern |
| ACC-07 (Anteil) | DE/EN-Schlüssel, axe beide Themes/Sprachen | unit + E2E Server | `node --test test/unit/i18n.test.mjs`, `npm run test:e2e:server -- data-a11y.spec.js` | ❌ W0 |
| Übertrag a | Fokusfeld sichtbar bei 320×568 und 375×667, Fuß ≤ 72 px | E2E Server | `npm run test:e2e:server -- dialog-small.spec.js` | ❌ W0 |
| Übertrag a | Fuß ≤ 72 px bei 320 px: Server-Import-Dialog und Konto-löschen-Dialog | E2E Server | `npm run test:e2e:server -- data-server.spec.js`, `account-delete.spec.js` | ❌ W0 |
| Übertrag b | Versatz ≤ 4 px, eine Ansage | unit + E2E | `node --test test/unit/notify.test.mjs`, `conflict.spec.js` | ändern |
| Übertrag c / SYNC-02 | Kontakt-Löschen mit `version`, Konfliktdialog | unit + E2E Server | `node --test test/unit/contacts-undo.test.mjs`, `conflict.spec.js` | ergänzen |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `test/unit/import-merge.test.mjs`, `test/unit/self-contact.test.mjs`
- [ ] `server/test/migrate-account-contact.db.test.mjs`, `reset-db.db.test.mjs`, `account-contact.db.test.mjs`, `account-delete.db.test.mjs`, `import.db.test.mjs`
- [ ] `test/e2e-server/account.spec.js`, `data-server.spec.js`, `data-a11y.spec.js`, `dialog-small.spec.js`
- [ ] `resetDb` in `server/test/helpers/pg-repo.mjs` an den neuen FK anpassen (ohne `cascade`)

Framework-Installation: keine.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Ansagen von Import-Ergebnis, Konflikt-Hinweis, Konto löschen genau einmal | ACC-02/04, SYNC-02 | Screenreader | NVDA+Firefox, VoiceOver+Safari |
| Bildschirmtastatur verdeckt kein Fokusfeld | Übertrag a | echtes Mobilgerät | iOS/Android, Konflikt im Task-Dialog auslösen |
| Forced Colors, 200 % Zoom, 320 px | ACC-07 Anteil | visuelle Abnahme | Windows-Kontrastmodus, Zoom |
| Rechtstexte inhaltlich | ACC-06 | juristische Prüfung | siehe MORNING-CHECKS „Juristisch prüfen (Phase 13)“ |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
