---
phase: 11-rest-api-httprepository-und-moduswechsel
fixed_at: 2026-12-29T00:00:00Z
review_path: .planning/phases/11-rest-api-httprepository-und-moduswechsel/11-REVIEW.md
iteration: 3
findings_in_scope: 1
fixed: 1
skipped: 0
status: all_fixed
---

# Phase 11: Bericht zu den Review-Fixes (Iteration 3, letzte Iteration)

**Behoben am:** 2026-12-29
**Quell-Review:** .planning/phases/11-rest-api-httprepository-und-moduswechsel/11-REVIEW.md (Re-Review, Iteration 3)
**Iteration:** 3

**Zusammenfassung:**
- Befunde im Umfang (Critical und Warning): 1
- Behoben: 1
- Übersprungen: 0
- Zusätzlich erledigt: IN-10. Ohne diesen Fix wäre der bewusste zweite Speichern-Klick im Kontaktdialog nicht erreichbar.
- Die Info-Befunde IN-01 bis IN-06, IN-08 und IN-11 liegen außerhalb des Umfangs (`critical_warning`) und sind weiter offen.

**Historie:**
- **Iteration 1:** CR-01 `restore-record` nur in Contract-Instanzen (c60344d), WR-01 Undo-Token einmalig (78098ec), WR-02 Sitzung vor dem Body-Limit (749b047), WR-03 Anhangs-Cache (d2d7e4f) und WR-04 idempotentes Anlegen per Client-id (4a09a72).
- **Iteration 2:** WR-01 `createOnce` zieht spätere Eingaben als versioniertes Update nach (4a2faa1). WR-02 Anhänge mit `no-store`, und Logout klappt auch ohne gültige Sitzung (a839f2e, 07e8757). Dazu IN-07 (27a3d5c).
- **Iteration 3** (dieser Bericht) schließt die Lücke aus dem Fix 4a2faa1: Das Nachziehen nutzte die Version des frisch geladenen Datensatzes.

**Arbeitsweise:** Wie in den Iterationen 1 und 2 lief alles direkt im main-Checkout, nicht in einem eigenen Worktree. Der Orchestrator hatte das so vorgegeben. Die Tests brauchen `node_modules`, `.env` und die laufende Docker-Test-DB.

**Prüfungen:**
- `npm run lint`: sauber
- `npm run test:unit`: 641 grün
- `npm run test:server:full`: 390 grün, 0 übersprungen
- gezielte lokale E2E-Specs task-dialog, contacts, attachments, draft-restore und server-notices (`--project=edge`): 43 grün
- `npm run test:e2e:server`: Ergebnis siehe unten

## Behobene Befunde

### WR-01: `createOnce` überschreibt fremde Änderungen ohne Konfliktmeldung

**Geänderte Dateien:** `src/data/create-once.js`, `src/task/dialog.js`, `src/app/contacts/controller.js`, `test/unit/create-once.test.mjs`
**Commit:** a51d136
**Status:** fixed: requires human verification (Logikänderung)
**Umsetzung:**
- `createOnce` hat die neue Option `baseVersion` (Standard 1, also die eigene Anlage). Im `exists`-Zweig läuft das Update mit dieser Basis statt mit `stored.version`. Hat jemand den angekommenen Datensatz inzwischen geändert, liefert das Update `CONFLICT` (`reason: 'version'`), und nichts wird still überschrieben. Die Abkürzung „unverändert, kein Update“ bleibt bestehen.
- Task-Dialog: Die Basis wird vor `onExists` festgehalten (`state.task?.version ?? 1`). Beim ersten Nachziehen ist sie 1. Ein Konflikt nimmt den bestehenden Pfad: neu laden, Meldung `server.conflict.task`, das Formular bleibt offen. Danach trägt `state.task` die geladene Version, und erneutes Speichern überschreibt bewusst, wie im Bearbeiten-Modus.
- Kontaktdialog: neue lokale `pendingBase`. `openForm` setzt sie auf 1. Bei einem Konflikt übernimmt `saveFailed` nach dem Neuladen die Version des schon angelegten Kontakts (`pendingId`) und meldet jetzt kontaktspezifisch `server.conflict.contact` statt `server.conflict.generic`. Erneutes Speichern überschreibt danach bewusst.
- Unit-Tests: Der alte Test „Version kommt vom gespeicherten Stand“ prüft jetzt die Basis: Standard 1 und eine explizite `baseVersion`. Neuer Test mit MemoryEngine: Die Anlage kommt an, B ändert (Version 2), die Wiederholung mit Basis 1 ergibt einen Versionskonflikt, und der Stand von B bleibt erhalten. Ein Speichern mit Basis 2 überschreibt dann bewusst (Version 3, weiter nur ein Datensatz). Der Positivfall „Timeout, Formular geändert, neue Werte gespeichert“ bleibt unverändert grün.
- **Bitte von Hand prüfen:** auf dem geteilten Board mit zwei Konten. A legt an, die Antwort geht verloren, B ändert die Karte bzw. den Kontakt, A speichert erneut. Erwartet wird eine Konfliktmeldung mit offenem Dialog, und der zweite Klick überschreibt.

## Zusätzlich behoben (Info)

### IN-10: Kontaktdialog meldet die eigene, schon angelegte Anlage als „E-Mail vergeben“

**Geänderte Dateien:** `src/app/contacts/controller.js`
**Commit:** 6df1006
**Umsetzung:** Die E-Mail-Vorprüfung schließt jetzt auch `pendingId` aus. Nach der Konfliktmeldung aus WR-01 steht der eigene, schon angelegte Kontakt in der neu geladenen Liste. Ohne diese Ausnahme hätte der zweite Speichern-Klick an „E-Mail vergeben“ geendet.

## Server-E2E

`npm run test:e2e:server`: 87 von 87 grün (3,3 min), schon im ersten Lauf.

---

_Behoben: 2026-12-29_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 3_
