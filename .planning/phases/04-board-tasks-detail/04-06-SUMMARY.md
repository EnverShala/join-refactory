---
phase: 04-board-tasks-detail
plan: 06
subsystem: task-attachments
tags: [attachments, lightbox, image-pipeline, a11y]
requires: [04-03, 04-05]
provides: [createAttachmentEditor, openLightbox]
affects: [src/task/dialog.js]
key-files:
  created: [src/task/attachments.js, src/task/lightbox.js, test/e2e/attachments.spec.js]
  modified: [src/task/dialog.js, board.html, styles/components/task-dialog.css, src/i18n/de.js, src/i18n/en.js]
requirements-completed: [TSK-02, TSK-03]
completed: 2026-12-23
---

# Phase 4 Plan 06: Anhänge und Lightbox Summary

Anhang-Editor (sequenzielle Pipeline, Persistenz erst beim Speichern) und Lightbox (Pfeiltasten, Download, Löschen im Edit-Modus, Object-URL-Widerruf) im Task-Dialog.

## Ergebnis
- `createAttachmentEditor` in View- und Formularmodus, Dirty-Check, `commit(taskId)` mit Fehlerliste, `destroy()` widerruft alle URLs.
- `openLightbox` als eigenes `dialog.lightbox`; Esc schließt nur die Lightbox, Fokus zurück auf das Thumbnail.
- E2E (5 Tests): exif+resize, type error, size error, limit, lightbox+objecturl; alle grün.
- Commits: c5afb73 (Module, CSS, i18n), 6b9d2be (Dialog-Einbindung, E2E).

## Deviations
- [Rule 3] Sechs zusätzliche i18n-Schlüssel (DE/EN) für Status- und Thumbnail-Texte.
- [Rule 3] Fixture `make-jpeg-exif` liefert kein dekodierbares JPEG; der Test spleißt das APP1-Segment in ein Canvas-JPEG.
- CSS in den bestehenden @layer-Block integriert (css-rules verlangt genau einen).
- Reihenfolge der Thumbnails folgt der IDB-Reihenfolge (UUID), nicht der Einfügereihenfolge.

## Deferred Issues
- `test/e2e/task-dialog.spec.js` "delete commit" schlägt fehl, auch ohne die Änderungen dieses Plans (aus 04-05 vorhanden): "Zweite" bleibt nach Schließen des Toasts in IDB. Siehe MORNING-CHECKS.
- Manuelle Prüfung: Screenreader-Ansagen der Lightbox, Touch-Layout mobil.

## Self-Check: PASSED
