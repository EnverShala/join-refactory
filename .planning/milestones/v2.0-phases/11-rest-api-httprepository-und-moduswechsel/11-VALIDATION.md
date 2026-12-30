---
phase: 11
slug: rest-api-httprepository-und-moduswechsel
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-29
---

# Phase 11 — Validation Strategy

> Validierungsvertrag dieser Phase: welche Tests während der Ausführung laufen und wann.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (Unit, Server-Integration), `@playwright/test` 1.66.1 (E2E) |
| **Config file** | `playwright.config.js`, `playwright.server.config.js` |
| **Quick run command** | `npm run test:unit` |
| **Full suite command** | `npm run lint && npm test && npm run db:test:up && npm run test:server:full && npm run test:e2e:server` |
| **Estimated runtime** | ~180 seconds |

Achtung: Ohne Docker überspringt `npm run test:server` die Tests still. Im Phasen-Gate deshalb `test:server:full` verwenden. `npm test` enthält die Server-E2E nicht.

---

## Sampling Rate

- **After every task commit:** `npm run test:unit` und die betroffene Server-Testdatei ausführen.
- **After every plan wave:** `npm run lint && npm run test:unit && npm run test:server:full` ausführen.
- **Before `/gsd:verify-work`:** `npm test && npm run test:e2e:server` müssen grün sein.
- **Max feedback latency:** 60 seconds (Quick run)

---

## Per-Task Verification Map

Task-IDs im Format 11-NN-T<Task> (Plan, Task). Ergänzende Unit-Tests: 11-02-T1/T3 (pg-engine, undo-store), 11-03-T2 (notify, storage-notice), 11-04-T1 (task-queue), 11-05-T1 (delete-queue), 11-08-T1/T2 (http-repository), 11-10-T1 (session-expiry), 11-11-T1/T2 (mode-call-sites, settings-daten). Die Anforderungen sind den Testdateien so zugeordnet:

| Task-ID | Requirement | Verhalten | Test Type | Automated Command / Datei | File Exists | Status |
|---------|-------------|-----------|-----------|---------------------------|-------------|--------|
| 11-08-T3 | SYNC-01 | Contract-Suite über HTTP | integration | `server/test/contract-http.db.test.mjs` | ❌ W0 | ⬜ pending |
| 11-01-T1 | SYNC-01 | Hin- und Rückweg aller Fehlerklassen über das Wire-Format | unit | `test/unit/wire.test.mjs` | ❌ W0 | ⬜ pending |
| 11-13-T2 | SYNC-01 | Browser-Lauf mit Cookie und Blob | e2e | `test/e2e-server/contract.spec.js` | ❌ W0 | ⬜ pending |
| 11-13-T3 | SYNC-01 | Zwei Nutzer, ein Board; bei gleicher Version gewinnt genau einer | e2e | `test/e2e-server/shared-board.spec.js` | ❌ W0 | ⬜ pending |
| 11-14-T2 | SYNC-03 | 409 rollt zurück, Ansage und Fokus auf der Karte; schnelle Folge ohne Schein-Konflikt | e2e | `test/e2e-server/move-conflict.spec.js` | ❌ W0 | ⬜ pending |
| 11-06-T3 | SYNC-07 | Undo samt Anhängen und Zuweisungen; fremder Nutzer erhält 404; TTL; zweiter Restore ergibt 409 | integration | `server/test/undo.db.test.mjs` | ❌ W0 | ⬜ pending |
| 11-13-T3 | SYNC-07 | Meldung "bereits gelöscht" (Task, Kontakt) | e2e | `test/e2e-server/shared-board.spec.js` | ❌ W0 | ⬜ pending |
| 11-07-T2 | SYNC-08 | Magic Bytes, SVG, Größe, Anzahl; ohne Cookie 401; Header; Löschen entfernt Blobs | integration | `server/test/attachments.db.test.mjs` | ❌ W0 | ⬜ pending |
| 11-09-T1 | SYNC-09 | Weiche in `openRepositoryFor`, kein IDB-Zugriff | unit | `test/unit/open-for-account.test.mjs` | ❌ W0 | ⬜ pending |
| 11-14-T1 | SYNC-09 | Gast ohne `/api`, Konto ohne `join-*`, Wechsel ohne Datenänderung | e2e | `test/e2e-server/mode.spec.js` | ❌ W0 | ⬜ pending |
| 11-14-T3 | AUTH-14 | 401 führt zu Hinweis, Rückkehr und Entwurf; fremdes Konto verwirft den Entwurf; fremdes `next` wird abgelehnt | e2e | `test/e2e-server/session-expiry.spec.js` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

Dazu kommen:
- `default-deny.test.mjs` (vorhanden) deckt neue Routen automatisch ab.
- axe prüft die Login-Seite mit Hinweis und einen Dialog mit Hinweis, jeweils in DE und EN.

---

## Wave 0 Requirements

- [ ] Testdateien laut Tabelle oben
- [ ] `resetDb` um `undo_log` und `undo_blobs` erweitern
- [ ] Helfer für einen angemeldeten `fetchImpl` in `server/test/helpers/`
- [ ] Contract-Server (Port 4175, Wegwerf-DB) und Teardown in `tools/`
- [ ] `test/unit/delete-queue.test.mjs`, `http-gateway.test.mjs` und `auth-gateway.test.mjs` anpassen

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Ansage bei Verschiebe-Konflikt und Meldungen bei "gelöscht"/Undo im Screenreader | SYNC-03, SYNC-07 | Die Ansage selbst prüft kein Automat zuverlässig. | NVDA + Firefox: Karte per Tastatur verschieben, während ein zweiter Nutzer sie ändert; die Ansage abhören. |
| Sitzungshinweis auf der Login-Seite, Fokusreihenfolge | AUTH-14 | Ob der Hinweis verständlich ist und gut auffindbar, muss ein Mensch beurteilen. | Cookie löschen, eine Aktion auslösen, auf der Login-Seite mit Tastatur und Screenreader prüfen. |
| `DELETE` mit `keepalive` beim Verlassen der Seite | SYNC-07 | Das Verhalten beim Entladen der Seite hängt vom Browser ab. | Task löschen, sofort zu einer anderen Seite wechseln, danach prüfen, ob der Task fehlt. |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
