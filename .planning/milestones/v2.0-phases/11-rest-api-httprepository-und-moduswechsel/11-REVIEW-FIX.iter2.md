---
phase: 11-rest-api-httprepository-und-moduswechsel
fixed_at: 2026-12-29T00:00:00Z
review_path: .planning/phases/11-rest-api-httprepository-und-moduswechsel/11-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 11: Bericht zu den Review-Fixes

**Behoben am:** 2026-12-29
**Quell-Review:** .planning/phases/11-rest-api-httprepository-und-moduswechsel/11-REVIEW.md
**Iteration:** 1

**Zusammenfassung:**
- Befunde im Umfang (Critical und Warning): 5
- Behoben: 5
- Übersprungen: 0
- Info-Befunde IN-01 bis IN-06 liegen außerhalb des Umfangs (`critical_warning`) und sind offen.

**Prüfungen nach jedem Fix:** `npm run lint`, `npm run test:unit` (zuletzt 637 grün) und `npm run test:server:full` (zuletzt 389 grün, 0 übersprungen). Nach WR-04 liefen gezielt die lokalen E2E-Specs task-dialog, contacts, attachments, server-notices und draft-restore (43 grün). Zum Schluss lief einmal `npm run test:e2e:server` (87 von 87 grün).

## Behobene Befunde

### CR-01: `POST /api/{entity}/restore-record` lässt `version` und Zeitstempel vom Client setzen

**Geänderte Dateien:** `server/app.mjs`, `server/routes/entities.mjs`, `server/test/helpers/api.mjs`, `server/test/contract-http.db.test.mjs`, `server/test/entities.db.test.mjs`, `tools/e2e-server.mjs`, `src/data/schema.js`, `test/unit/schema.test.mjs`
**Commit:** c60344d
**Umsetzung:**
- `createApp` hat die neue Option `contractRoutes` (Standard `false`). Nur mit `true` wird `restore-record` registriert. Gesetzt ist sie in der Contract-Suite über HTTP, in der lockeren E2E-Instanz auf Port 4175 und im Entitäten-Test. `server/main.mjs` (Produktion) kennt die Route nicht mehr, dort antwortet sie mit 404.
- Neue Obergrenze `LIMITS.version = 1_000_000_000`, geprüft in `validateRecord` (Modus `record`) und in `normalizePatch`. Damit kann `version + 1` nie über das int4-Maximum laufen.
- Die Zeitstempel prüft `isIso` wie bisher. Von außen lassen sie sich nur noch über die Testroute setzen.
- Neue Tests: 404 ohne `contractRoutes`, 422 bei `version: 2147483647`, Unit-Test für die Obergrenze in `record` und `patch`.

### WR-01: Undo-Token beliebig oft einlösbar

**Geänderte Dateien:** `server/migrations/0007_undo_used.sql` (neu), `server/db/undo-store.mjs`, `server/routes/entities.mjs`, `server/test/undo.db.test.mjs`, `server/test/migrate.db.test.mjs`
**Commit:** 78098ec
**Umsetzung:**
- Die Migration 0007 fügt `undo_log.used_at` hinzu.
- `restoreWithUndo` löst den Token in derselben Transaktion über einen `inTx`-Hook ein (`consumeUndo`). Dabei wird `used_at` gesetzt, der Snapshot auf `{}` geleert und `undo_blobs` gelöscht (Datensparsamkeit). Haben zwei parallele Anfragen denselben Token, scheitert die zweite und wird zurückgerollt.
- `loadUndo` ignoriert eingelöste Einträge.
- Ein zweiter Aufruf liefert `409 CONFLICT` mit `reason: 'exists'` (`isUndoUsed`), auch wenn der Datensatz inzwischen erneut gelöscht wurde. Abweichend vom Vorschlag „404/410“ im Auftrag bleibt es bei 409 exists. Das ist das bestehende Fehlerformat für diesen Fall: Der Vertrag und der vorhandene Test „zweiter Restore mit derselben undoId: 409 exists“ verlangen es, und 410 kennt das Wire-Format nicht.
- Neue Tests: das Szenario aus dem Review (A stellt wieder her, B ändert und löscht, A's alter Token gibt 409, B's eigenes Undo bringt B's Stand zurück) und die Freigabe der Undo-Bytes nach dem Einlösen.

### WR-02: Body-Limit puffert vor der Sitzungsprüfung

**Geänderte Dateien:** `server/app.mjs`, `server/test/app.test.mjs`
**Commit:** 749b047
**Umsetzung:**
- Die neue Reihenfolge ist CSRF, Sitzung, Default-deny und erst danach die Body-Limits. Sitzung und Default-deny lesen keinen Body.
- Signup und Login bleiben öffentlich (Allowlist) und laufen danach durch das 16-KB-Auth-Limit.
- Der vorhandene 413-Test für Entitätspfade arbeitet jetzt mit einer angemeldeten Fake-Sitzung.
- Neuer Test: ein unauthentifizierter, chunked Body von etwa 6 MB ohne `content-length` an `/api/attachments` und `/api/tasks` ergibt 401, und vom Stream werden höchstens 2 Chunks gelesen. Gegenprobe: Ohne den Fix scheitert der Test mit 413.

### WR-03: Anhänge ein Jahr `immutable` im Browser-Cache

**Geänderte Dateien:** `server/routes/attachments.mjs`, `server/routes/auth.mjs`, `server/test/attachments.db.test.mjs`, `server/test/auth/login.db.test.mjs`
**Commit:** d2d7e4f
**Umsetzung:**
- `/api/attachments/:id/content` antwortet mit `Cache-Control: private, no-cache` und einem starken ETag `"<id>"`. Unter einer id ändern sich Bytes und Typ nie.
- `If-None-Match` (Liste, `*` und die Form `W/` werden akzeptiert) ergibt 304. Das gilt nur nach der Sitzungsprüfung durch die Middleware und nur, wenn der Anhang noch existiert. Die Existenzprüfung liest die Bytes nicht.
- Nach dem Löschen kommt 404, ohne Sitzung 401.
- Wie im Review vorgeschlagen, setzt `POST /api/auth/logout` zusätzlich `Clear-Site-Data: "cache"`.
- Neue Tests decken 304, 200 bei fremdem ETag, 401, 404 nach dem Löschen und den Logout-Header ab.

### WR-04: Nicht idempotente Anlagen erzeugen Duplikate

**Geänderte Dateien:** `src/data/create-once.js` (neu), `src/task/dialog.js`, `src/app/contacts/controller.js`, `src/task/attachments.js`, `test/unit/create-once.test.mjs` (neu), `server/test/attachments.db.test.mjs`
**Commit:** 4a09a72
**Umsetzung:**
- Die Create-Routen akzeptierten Client-UUIDs schon vorher und antworten bei Wiederholung mit 409 exists. Ein Server-Umbau war deshalb nicht nötig.
- Der Task-Dialog erzeugt `state.pendingId` einmal je Anlege-Sitzung (`renderEdit` im create-Modus), der Kontaktdialog `pendingId` in `openForm`.
- `createOnce(api, input, id)` legt mit dieser festen id an. Bei `CONFLICT exists` lädt es den gespeicherten Datensatz per `get` und gibt ihn zurück, statt ein Duplikat anzulegen.
- Neue Bilder erhalten beim Hinzufügen eine `uploadId`. `commit` schickt sie mit und wertet `exists` als erfolgreich. Nach dem Erfolg wird `it.id` gesetzt, damit ein erneutes `commit` das Bild nicht noch einmal hochlädt.
- Neue Tests: Unit-Tests für `createOnce` und `isExists` (mit MemoryEngine) und ein Server-Test für einen wiederholten Upload mit derselben id (409, kein zweites Bild).
- Bitte von Hand prüfen: Wurde zwischen Timeout und Wiederholung das Formular geändert, übernimmt der Client den zuerst gespeicherten Stand. Die späteren Änderungen gehen dann verloren, ohne dass der Nutzer es sieht. Gewählt wurde das bewusst, damit nichts doppelt angelegt wird.

## Server-E2E

`npm run test:e2e:server` (2 Worker) nach allen Fixes: 87 von 87 grün (3,3 min), darunter die Contract-Suite im Browser gegen die lockere Instanz 4175 mit `contractRoutes`.

---

_Behoben: 2026-12-29_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
