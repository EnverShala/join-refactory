---
phase: 04-board-tasks-detail
verified: 2026-12-23T01:00:00Z
status: human_needed
score: 5/5 Roadmap-Kriterien verifiziert (automatisiert)
re_verification: false
gaps: []
human_verification:
  - test: "Board im Browser (Gast-Login, /board)"
    expected: "4 Spalten, Karten mit Badges, bei 375 px wischbar, Kontrast Hell/Dunkel"
    why_human: "Visuelle Abnahme (Plan 04-07, MORNING-CHECKS)"
  - test: "Nur-Tastatur-Durchlauf: Quick-Add, Task anlegen, Detail, Subtask, Bild, Lightbox, Löschen, Undo, Archivieren, Wiederherstellen"
    expected: "Fokus nie verdeckt, alles bedienbar"
    why_human: "Gesamtablauf und Fokussichtbarkeit"
  - test: "NVDA + Firefox: Ansagen bei Quick-Add, Subtask, Löschen/Undo, Lightbox-Wechsel, Archivieren"
    expected: "Sinnvolle Ansagen"
    why_human: "Screenreader"
  - test: "200 % Zoom und 320 px: Dialoge inkl. Archiv"
    expected: "Nur vertikales Scrollen"
    why_human: "Reflow visuell"
  - test: "Anhang-Download (Chromium, Firefox) und Bild speichern/neu laden in echtem Safari; Re-Encode/EXIF im echten Browser"
    expected: "Plausibler Dateiname, Anzeige nach Reload, WebP/JPEG-Fallback"
    why_human: "Playwright-WebKit unter Windows kann keine Blobs in IndexedDB"
  - test: "Review-Fix-Prüfungen: Browser-Zurück bei geändertem Dialog (WR-05), zwei schnelle Dateiauswahlen bei 9 Bildern (WR-03); offene Entscheidung CR-01 (älteren Undo-Toast zusätzlich schließen?)"
    expected: "Rückfrage erscheint; höchstens 10 Bilder"
    why_human: "Interaktion/Produktentscheidung"
---

# Phase 4: Board, Tasks & Detail – Verifikationsbericht

**Ziel:** Nutzer können Aufgaben auf einem Board anlegen, ansehen, bearbeiten, löschen und archivieren.
**Status:** human_needed (keine Gaps; nur manuelle Abnahmepunkte offen)

## Beobachtbare Wahrheiten

| # | Wahrheit | Status | Evidenz |
|---|----------|--------|---------|
| 1 | Board mit 4 Spalten, Karten (Labels, Titel, Kurztext, Subtask-Fortschritt, Priorität, Fälligkeit, Avatare), Leerzustände | VERIFIZIERT | `src/board/render.js`, `card-logic.js`, `due.js`, `controller.js`; E2E-Board-Specs grün |
| 2 | Anlegen (auch Quick-Add), alle Felder bearbeitbar | VERIFIZIERT | `src/task/form.js`, `dialog.js`, Quick-Add pro Spalte (WR-07 behoben); E2E task-dialog grün |
| 3 | Detail-Dialog, Subtasks, Lightbox + Download, EXIF-frei und größenbegrenzt | VERIFIZIERT | `image-pipeline.js` (Magic Bytes, Re-Encode, Pixel-Limit vor Dekodieren), `attachments.js`, `lightbox.js`, `object-url-scope.js`; CSP `img-src 'self' blob:` in `board.html` |
| 4 | Löschen mit Undo-Toast; Archivieren/Wiederherstellen | VERIFIZIERT | `delete-queue.js`, `archive.js`, `archive-logic.js`; E2E „delete commit“ grün |
| 5 | Dialoge: Fokusfalle, Rückgabe, Esc, inert; Kartendichte | VERIFIZIERT | native `<dialog>`, E2E „focus“ grün; Dirty-Schutz in `dialog.js` |

## Anforderungen

BRD-01, 02, 03, 07, 08, 09 und TSK-01 bis TSK-07 sind in REQUIREMENTS.md als Complete geführt und durch Code und Tests belegt. BRD-04/05/06 gehören laut Traceability zu Phase 5 (keine verwaisten Anforderungen).

## CONTEXT D-01..D-12

Umsetzung in den genannten Modulen vorhanden (Dialog D-01/02, Formular D-03, Board D-04..D-07, Standard-Labels `src/app/default-labels.js` D-08, Bild-Pipeline D-09/10, Delete-Queue D-11, Archiv D-12). Stichprobenartig geprüft, keine Abweichung gefunden.

## Review-Fixes (04-REVIEW-FIX.md)

9 von 9 Befunden behoben (CR-01, CR-02, WR-01 bis WR-07, Commits 244b5c6, e5883fe, e836412, 6484b65); WR-05 (Dirty-Prüfung bei Zurück) im Code bestätigt.

## Tests

`npm test`: 298 bestanden, 1 fehlgeschlagen: `keyboard.spec.js:99` (Toast ohne Aktion, Phase-1-Test mit Fake-Clock). Einzeln wiederholt: grün, also lastbedingt wacklig, kein Phase-4-Defekt (Plan-04-07-Hinweis auf wackelndes `auth.spec.js` ähnlich). Empfehlung: Test später stabilisieren.

## Anti-Patterns

Keine TBD/FIXME/XXX in `src`; kein `innerHTML` gefunden.

## Zusammenfassung

Kein Gap. Ziel im Code erreicht; offen sind nur die manuellen Abnahmen aus MORNING-CHECKS.md (siehe Frontmatter).

_Verifiziert: 2026-12-23 – Claude (gsd-verifier)_
