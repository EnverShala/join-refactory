---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 03
subsystem: ui
tags: [i18n, notify, toast, dialog, a11y, servermodus]
requires: []
provides:
  - "16 neue i18n-Schlüssel (DE/EN) für Meldungen im Servermodus"
  - "src/ui/notify.js: notify(), clearDialogNotice(), pickChannel()"
  - "remoteMessageKey() und Servermodus-Zweig in reportStorageError"
affects: [11-04, 11-05, 11-10, 11-12]
tech-stack:
  added: []
  patterns:
    - "Ein Meldungskanal: Toast, bei offenem modalem Dialog .inline-notice[data-notice=server] mit role=status"
key-files:
  created:
    - src/ui/notify.js
    - test/unit/notify.test.mjs
    - test/unit/storage-notice.test.mjs
  modified:
    - src/i18n/de.js
    - src/i18n/en.js
    - src/app/storage-notice.js
    - test/unit/budget.test.mjs
key-decisions:
  - "Oberster Dialog = der Dialog mit dem Fokus, sonst der letzte in Dokumentreihenfolge (querySelectorAll kennt die Öffnungsreihenfolge nicht)"
  - "remoteMessageKey liefert für fachliche Serverfehler (z. B. CONFLICT) undefined, damit Aufrufer sie selbst behandeln"
requirements-completed: [SYNC-03, SYNC-07, AUTH-14]
duration: 8min
completed: 2026-12-29
---

# Phase 11 Plan 03: Meldungskanal und Servermodus-Texte Summary

**`notify()` gibt Meldungen genau einmal als Toast oder Dialog-Hinweis aus, und `reportStorageError` zeigt im Servermodus keine Browser-Speicher-Texte mehr.**

Hinweis zu `requirements-completed`: Die IDs stammen aus dem Plan-Frontmatter. Dieser Plan liefert nur die Bausteine; vollständig erfüllt sind SYNC-03, SYNC-07 und AUTH-14 erst mit den Folgeplänen.

## Performance

- **Dauer:** ca. 8 min
- **Abgeschlossen:** 2026-12-29
- **Tasks:** 2
- **Dateien:** 7

## Task Commits

1. **Task 1: i18n-Schlüssel DE/EN** - `0a62bee` (feat)
2. **Task 2 (TDD RED):** `0c828f0` (test)
3. **Task 2 (TDD GREEN):** `bfbd8ec` (feat)

## Verifikation

- `npm run test:unit`: 550 von 550 grün
- `npm run lint`: ohne Befund
- Einmalige Prüfung in Edge (Wegwerf-Skript, nicht eingecheckt): kein doppelter Toast, Hinweis nur im obersten Dialog (auch wenn er im DOM vor dem unteren steht), Fokus unverändert, neuer Hinweis ersetzt den alten, nach `close` entfernt

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] JS-Budgets angehoben**
- **Gefunden bei:** Task 1 (board.html) und Task 2
- **Problem:** `budget.test.mjs` schlug durch die neuen Texte und `notify.js` auf sechs Seiten fehl
- **Lösung:** auf ganze KB aufgerundeter Messwert plus 1 KB (vom Plan ausdrücklich erlaubt)

| Seite | Messwert (B gzip) | Budget alt -> neu (KB) |
|-------|-------------------|------------------------|
| board | 110351 | 106 -> 109 |
| contacts | 60419 | 58 -> 61 |
| dashboard | 54295 | 52 -> 55 |
| login | 55474 | 53 -> 56 |
| settings | 55592 | 53 -> 56 |
| signup | 58233 | 56 -> 58 |

- **Commit:** `bfbd8ec`. Der Commit `0a62bee` allein liegt bei board.html noch 283 B über dem Budget.

Die Pläne 11-11 und 11-12 nennen noch die alten Budgetwerte. Ändern parallele Pläne dieselben Zeilen, ist beim Zusammenführen ein Konflikt möglich.

`auth.error.sessionExpired` hat in DE bereits den geforderten Text; EN ("Please log in again.") blieb unverändert.

## Offene Punkte für Plan 11-05

**`askDiscard` in `src/task/dialog.js` wird vom Server-Hinweis blockiert.** Die Datei lag außerhalb dieses Plans und wurde nicht geändert. Zeile 194 prüft `dialog.querySelector('.inline-notice')`. Steht ein Server-Hinweis im Dialog und ist das Formular ungespeichert, verhindert `cancel` das Schließen, die Rückfrage erscheint aber nicht: Esc tut dann nichts. Sobald Plan 11-05 `notify` im Task-Dialog aufruft, muss dort stehen:

- Zeile 194: `dialog.querySelector('.inline-notice:not([data-notice])')`
- Zeile 303 (`keep-editing`): derselbe Selektor, sonst kann der Server-Hinweis statt der Rückfrage entfernt werden

Der Text in Plan 11-05 erwähnt diese Änderung nicht. Der Kontakt-Dialog sollte bei der Umsetzung auf dasselbe Muster geprüft werden.

## Known Stubs

Keine. `notify` wird für Servermodus-Fehler erst wirksam, wenn das HttpRepository `err.remote` setzt (Folgepläne).

## Self-Check: PASSED

`src/ui/notify.js`, beide Testdateien und die Commits `0a62bee`, `0c828f0`, `bfbd8ec` sind vorhanden.
