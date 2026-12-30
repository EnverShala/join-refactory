---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 07
subsystem: api
tags: [rest, hono, anhaenge, upload, magic-bytes, csp, csrf, undo]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: makeRequestRepo, deleteWithUndo, restoreWithUndo, verifyImage (11-06), Fehler-Wire-Format (11-01), inTx-Hook (11-02)
provides:
  - REST-Routen unter /api/attachments (Upload, Liste, Metadaten, Content, Löschen, Restore)
  - uploadLimit(config) als wirksame Größengrenze
affects: [11-08]

tech-stack:
  added: []
  patterns:
    - "Anzahlgrenze im inTx-Hook: Zählen und Anlegen in einer Transaktion unter dem Schreib-Lock"
    - "Binärinhalte mit eigener Sandbox-CSP; die globale Middleware ergänzt nur fehlende Header"

key-files:
  created:
    - server/routes/attachments.mjs
    - server/test/attachments.db.test.mjs
  modified:
    - server/app.mjs

key-decisions:
  - "Wirksame Grenze ist min(UPLOAD_MAX_BYTES, 5 MiB); auch das Body-Limit vor dem Einlesen nutzt diesen Wert plus 1 KB"
  - "Eigenes Body-Limit (256 KB) auch auf /api/attachments/:id/restore"

patterns-established:
  - "Metadaten werden direkt aus der Tabelle attachments gelesen, ohne attachment_blobs anzufassen"

requirements-completed: []
completed: 2026-12-29
---

# Phase 11 Plan 07: Anhang-Routen Summary

**Roher Bild-Upload mit Größenlimit vor dem Einlesen, Magic-Byte-Prüfung und Anzahlgrenze im Schreib-Lock, bytes-freie Metadaten, nur angemeldet abrufbare Bytes mit Sandbox-CSP sowie Löschen mit Undo.**

## Accomplishments

- `POST /api/attachments?taskId=&name=&id=` nimmt JPEG, PNG, WebP und GIF an; SVG scheitert mit 415, falsche Signatur mit 422, zu große Bodies mit 413 `QUOTA`.
- Zwei parallele Uploads an der Grenze: genau einer gelingt.
- `GET .../content` liefert Content-Type aus der DB, `nosniff`, `default-src 'none'; sandbox` und `private, max-age=31536000, immutable`.
- Task-Löschung entfernt Zeilen und Blobs; einzelne Anhänge lassen sich per `undoId` byte-identisch wiederherstellen.

## Task Commits

1. **Task 2: HTTP-Tests (RED, vorgezogen)** - `0aa4dbb` (test)
2. **Task 1: Routen und Registrierung (GREEN)** - `84b5aa3` (feat)

## Verifikation

- `server/test/attachments.db.test.mjs` mit `REQUIRE_DB=1`: 17 von 17 grün (vor der Implementierung 16 rot).
- `npm run test:server:full`: 339 bestanden, 0 fehlgeschlagen, 0 übersprungen.
- `npm run lint`: ohne Befund.
- `test:unit` und E2E nicht ausgeführt: keine Änderung unter `src/` oder an den Seiten.

## Deviations from Plan

**Reihenfolge (TDD):** Beide Tasks sind als `tdd="true"` markiert, deshalb entstanden die Tests aus Task 2 vor den Routen aus Task 1.

**1. [Rule 2 - Fehlende Absicherung] Body-Limit für die Restore-Route**
- **Gefunden bei:** Task 1
- **Problem:** `/api/attachments/:id/restore` liest JSON und hatte kein eigenes Limit.
- **Lösung:** 256 KB wie bei den Entitäten, mit Test. Datei `server/app.mjs`, Commit `84b5aa3`.

**2. [Rule 2] Body-Limit auf die Schema-Grenze gedeckelt**
- **Problem:** `UPLOAD_MAX_BYTES` darf bis 50 MiB konfiguriert werden, das Schema erlaubt nur 5 MiB.
- **Lösung:** `uploadLimit(config)` statt `config.uploadMaxBytes + 1024` allein, damit größere Bodies nicht erst vollständig eingelesen werden. Commit `84b5aa3`.

## Hinweise für die Folgepläne

- **11-08 (HttpRepository):** `id` kann der Client vorgeben. Der Content-Type des Requests muss der Bildtyp sein; `DELETE` braucht weiterhin `content-type: application/json`.
- Die Anzahlgrenze gilt nur beim Upload. Das Wiederherstellen per `undoId` (einzelner Anhang oder ganzer Task) prüft sie nicht: Nach Löschen, Neu-Upload und Undo kann ein Task mehr als `UPLOAD_MAX_PER_TASK` Anhänge haben. Das Undo stellt damit bewusst nichts unvollständig wieder her. Soll die Grenze hart sein, braucht `restoreWithUndo` denselben Hook.
- `private, immutable` bedeutet, dass der Browser-Cache Bilder auch nach der Abmeldung behält (Threat T-11-25, akzeptiert). Der Plan sieht dafür einen Eintrag in MORNING-CHECKS vor; diese gemeinsame Datei wurde hier nicht angefasst.

## Commit-Trailer

Die Commits tragen laut Auftrag `Co-Authored-By: Claude Opus 5.5`. Ausgeführt wurde der Plan von Claude Sonnet 5.6, das auch die Umgebungsvorgabe nennt. Die Commits sind nicht gepusht.

## Known Stubs

Keine.

## Threat Flags

Keine neue Angriffsfläche außerhalb des `<threat_model>` im Plan.

## Self-Check: PASSED

- Dateien vorhanden: `server/routes/attachments.mjs`, `server/test/attachments.db.test.mjs`
- Commits vorhanden: `0aa4dbb`, `84b5aa3`
