---
phase: 11-rest-api-httprepository-und-moduswechsel
fixed_at: 2026-12-29T00:00:00Z
review_path: .planning/phases/11-rest-api-httprepository-und-moduswechsel/11-REVIEW.md
iteration: 2
findings_in_scope: 2
fixed: 2
skipped: 0
status: all_fixed
---

# Phase 11: Bericht zu den Review-Fixes (Iteration 2)

**Behoben am:** 2026-12-29
**Quell-Review:** .planning/phases/11-rest-api-httprepository-und-moduswechsel/11-REVIEW.md (Re-Review, Iteration 2)
**Iteration:** 2

**Zusammenfassung:**
- Befunde im Umfang (Critical und Warning): 2
- Behoben: 2
- Übersprungen: 0
- Zusätzlich erledigt: IN-07 (trivial, gleicher Bereich) und IN-09 (entfällt mit dem Fix zu WR-02).
- Die Info-Befunde IN-01 bis IN-06, IN-08, IN-10 und IN-11 liegen außerhalb des Umfangs (`critical_warning`) und sind weiter offen.

**Historie aus Iteration 1:** CR-01 `restore-record` nur in Contract-Instanzen (c60344d), WR-01 Undo-Token einmalig (78098ec), WR-02 Sitzung vor dem Body-Limit (749b047), WR-03 Anhangs-Cache mit `no-cache` und ETag (d2d7e4f, in dieser Iteration durch WR-02 ersetzt) und WR-04 idempotentes Anlegen per Client-id (4a09a72, in dieser Iteration durch WR-01 ergänzt). Laut Re-Review sind CR-01 und die Fixes zu WR-01 und WR-02 aus Iteration 1 vollständig behoben.

**Prüfungen:** Nach jedem Fix liefen `npm run lint` (sauber) und `npm run test:unit` (640 grün). Nach WR-02 lief `npm run test:server:full` (390 grün, 0 übersprungen). Nach WR-01 liefen gezielt die lokalen E2E-Specs task-dialog, contacts, attachments, draft-restore und server-notices (43 grün). Zum Schluss lief `npm run test:e2e:server`, das Ergebnis steht unten.

## Behobene Befunde

### WR-01: `createOnce` meldet „gespeichert“, verwirft aber spätere Änderungen

**Geänderte Dateien:** `src/data/create-once.js`, `src/task/dialog.js`, `test/unit/create-once.test.mjs`
**Commit:** 4a2faa1
**Status:** fixed: requires human verification (Logikänderung)
**Umsetzung:**
- Meldet der erneute `create` `CONFLICT exists`, lädt `createOnce` den gespeicherten Datensatz. Den aktuellen Eingabestand schreibt es dann als versioniertes Update mit dessen `version` nach. `id`, `version` und die als `immutable` übergebenen Felder fallen dabei aus dem Patch. Im Task-Dialog ist das `columnId`, denn Verschieben läuft über `move`.
- Hat sich seit dem ersten Versuch nichts geändert, gibt `createOnce` den gespeicherten Stand ohne Update zurück. So steigt die Version nicht unnötig, und es gibt kein zusätzliches Change-Event.
- Der neue Hook `onExists(stored)` setzt im Task-Dialog `state.task` auf den gespeicherten Stand. Scheitert das Nachschreiben mit einem Versionskonflikt, nimmt der Dialog den bestehenden Konfliktpfad: Die Bedingung ist jetzt `state.mode === 'edit' || state.task`. Dann wird neu geladen, `server.conflict.task` gemeldet, und das Formular bleibt offen. Erneutes Speichern überschreibt danach bewusst. Nebeneffekt: Ein Sitzungsentwurf trägt danach die id des angelegten Tasks, und die Wiederherstellung öffnet ihn im Bearbeiten-Modus statt eine zweite Aufgabe anzulegen.
- Im Kontaktdialog genügt der neue Standardweg von `createOnce`, die Daten (`name`, `email`, `phone`) sind vollständig patchbar. Ein Versionskonflikt beim Nachschreiben landet dort in `saveFailed` und wird als `server.conflict.generic` gemeldet.
- Neue Unit-Tests: „Timeout, Formular geändert, erneut speichern, neue Werte gespeichert“ (MemoryEngine, Version 2, ein Datensatz), das Herausfiltern der immutable Felder samt Version aus dem gespeicherten Stand, und ein Versionskonflikt beim Nachschreiben, der weitergereicht wird.
- Bitte von Hand prüfen: Liegt eine fremde Änderung genau zwischen `get` und `update`, kommt die Konfliktmeldung, und der zweite Speichern-Klick überschreibt bewusst. Das entspricht der Semantik im Bearbeiten-Modus.

### WR-02: `Clear-Site-Data` fehlt bei abgelaufener Sitzung, `no-cache` lässt Bytes auf der Platte

**Geänderte Dateien:** `server/routes/attachments.mjs`, `server/middleware/session.mjs`, `server/routes/auth.mjs`, `server/test/attachments.db.test.mjs`, `server/test/auth/login.db.test.mjs`, `test/e2e-server/auth-server.spec.js`
**Commit:** a839f2e, 07e8757 (Nachtrag E2E-Test)
**Umsetzung:**
- `/api/attachments/:id/content` antwortet mit `Cache-Control: private, no-store`. Fotos landen damit nicht mehr im Browser-Cache, auch nicht nach Löschen, Sitzungsablauf oder Abmelden. Der ETag/304-Pfad (`etagOf`, `matchesEtag`, die Existenzabfrage) ist entfernt, weil er unter `no-store` toter Code wäre. Damit ist auch IN-09 erledigt (ETag aus der id).
- `POST /api/auth/logout` steht jetzt in `PUBLIC_ROUTES`. Mit abgelaufener, ungültiger oder fehlender Sitzung antwortet die Route 204 mit `Clear-Site-Data: "cache"`, denn `store.delete` liefert dann 0. Die CSRF-Prüfung bleibt (der vorhandene E2E-Test „fremder Origin auf Logout liefert 403“ läuft weiter). Das 16-KB-Limit für Auth-Routen gilt weiter.
- Tests: Der Content-Test erwartet `private, no-store` und keinen ETag. Der frühere 304-Test prüft jetzt, dass `If-None-Match` (auch `*`) 200 ergibt, ohne Sitzung 401 und nach dem Löschen 404. Neuer DB-Test: Logout mit schon beendetem Cookie und ganz ohne Cookie ergibt jeweils 204 samt Header. Der Default-deny-Test über alle Routen deckt die neue öffentliche Route automatisch ab. Der Server-E2E-Test „Abmelden mit bereits ungültiger Sitzung“ erwartet jetzt 204 samt `clear-site-data` statt 401.
- `http-gateway.js` braucht keine Änderung. Den 401-Fallback beim Logout gibt es weiter, für ältere Server ist er harmlos.

## Zusätzlich behoben (Info)

### IN-07: Verrutschter JSDoc-Block in `schema.js`

**Geänderte Dateien:** `src/data/schema.js`
**Commit:** 27a3d5c
**Umsetzung:** `/** @param {unknown} s */` steht wieder direkt über `function isIso(s)`.

## Server-E2E

Beim ersten Lauf von `npm run test:e2e:server` scheiterte ein Test: „Abmelden mit bereits ungültiger Sitzung“. Ursache war der Test selbst, nicht der Server. Playwrights `response.headers()` blendet sicherheitsrelevante Header wie `clear-site-data` aus. Der Test liest den Header jetzt über `allHeaders()` (Commit 07e8757). Danach liefen 87 von 87 grün (3,3 min).

---

_Behoben: 2026-12-29_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
