---
phase: 12-sync-konflikte-und-fehler-ux
plan: 03
subsystem: ui
tags: [dialog-hinweis, busy-guard, toast, a11y, top-layer]
requires:
  - phase: 12-sync-konflikte-und-fehler-ux (Plan 02, gleiche Welle)
    provides: "err.read bei GET-Fehlern aus http-client"
provides:
  - "notify mit title/actions/role/focus, appendNoticeText, clearDialogNotice"
  - "guard(button, fn) / isBusy(button)"
  - "modalDialogs / topModalDialog / orderModal ohne Importzyklus"
  - "Toast-Region im obersten Dialog, reattachToastRegion, installDialogToastRegions, visibleToastTexts, closeWithDialog"
  - "Lesefehler-Schlüssel server.error.read"
affects: [12-04, 12-07, 12-08, 12-09, 12-10]
tech-stack:
  added: []
  patterns: ["aria-busy/aria-disabled statt disabled", "Live-Region leer anlegen, dann befüllen"]
key-files:
  created:
    - src/ui/modal.js
    - src/ui/busy.js
    - test/unit/busy.test.mjs
  modified:
    - src/ui/notify.js
    - src/ui/toast.js
    - src/app/storage-notice.js
    - src/app/boot-page.js
    - test/unit/notify.test.mjs
    - test/unit/ui-modules.test.mjs
    - test/unit/storage-notice.test.mjs
    - test/e2e/labels.spec.js
    - test/e2e/palette.spec.js
key-decisions:
  - "Die Aktions-Buttons eines Hinweises werden gemeinsam gesperrt, damit 'erneut anwenden' und 'aktuellen Stand laden' nicht parallel laufen"
  - "opts.role hat Vorrang; ohne Angabe 'alert' mit Titel, sonst 'status'"
  - "toast() merkt sich das Schließen per Flag statt isConnected, damit handle.close() auch bei ausgehängtem Toast onClose auslöst"
requirements-completed: []
completed: 2026-12-29
---

# Phase 12 Plan 03: Gemeinsame UI-Bausteine für Konflikt- und Fehler-UX Summary

**Dialog-Hinweis mit Titel und zwei Aktionen direkt unter dem Dialogkopf, Busy-Guard per aria, Toast-Region im obersten modalen Dialog und neutraler Lesefehlertext.**

## Tasks

| Task | Inhalt | Commits |
|------|--------|---------|
| 1 | modal.js, busy.js, notify-Erweiterung (TDD) | `7f97a0a`, `11b47a1` |
| 2 | Toast-Region im Dialog, Umhängen beim Schließen, Lesefehlertext | `0ca50ea` |

Task 1: RED `7f97a0a`, GREEN `11b47a1`.

SYNC-02 und SYNC-06 sind hier nur vorbereitet, noch nicht erfüllt. Die Dialoge nutzen die Bausteine erst in Welle 2.

## Verifikation

- `npm run lint` und `npm run deps`: grün
- Gezielte Unit-Tests (notify, busy, ui-modules, storage-notice, toast-close): 25/25 grün
- `npm run test:unit`: 644/648; die 4 Fehler sind Budget-Fälle (siehe unten)
- **Keine Playwright-Läufe** (Vorgabe: parallele Executors, knapper Speicher). Die im Plan genannten Specs `server-notices` und `archive` sind damit nicht ausgeführt. Das Verhalten im Browser (Position, Fokus, Toast-Region, Umhängen) ist ungeprüft; der Orchestrator führt E2E nach dem Merge aus.

## JS-Budget (Anpassung in Plan 10 Task 2)

Messwerte `BUDGET_DUMP=1`, B gzip, JS:

| Seite | vorher | nachher | Budgettest |
|-------|--------|---------|------------|
| board | 122898 | 126326 | grün |
| contacts | 67374 | 70802 | rot |
| dashboard | 58126 | 61554 | grün |
| index | 12076 | 15489 | rot |
| login | 58399 | 61827 | rot (war schon vorher rot, 31 B über 57 KB) |
| settings | 55788 | 59216 | grün |
| signup | 60920 | 64348 | rot |

Zuwachs rund 3,4 KB je Seite. Gemessen in diesem Checkout mit `core.autocrlf=true` (Bestandsdateien CRLF, neue Dateien LF). `budget.test.mjs` wurde nicht geändert.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Strict-Mode-Kollision in E2E-Selektoren**
- **Gefunden in:** Task 2
- **Problem:** Die leere Toast-Region hat `role="status"`. `locator('[role="status"]')` in `labels.spec.js` und `palette.spec.js` träfe damit zwei Elemente.
- **Fix:** Selektor auf `[role="status"]:not(.toast-region)` eingegrenzt (nicht ausgeführt).
- **Commit:** `0ca50ea`

**2. [Rule 1 - Bug] handle.close() bei ausgehängtem Toast**
- **Problem:** Nach `replaceChildren()` im Dialog hätte der `isConnected`-Test `close()` und `onClose` verschluckt.
- **Fix:** Flag `closed` statt `isConnected`.
- **Commit:** `0ca50ea`

**3. Trailer**
- Die Commits tragen `Co-Authored-By: Claude Sonnet 5.6` statt des im Auftrag genannten `Claude Opus 5.5`: Ausführendes Modell ist Sonnet 5.6, und die Attributionsvorgabe der Laufzeitumgebung nennt diese Zeile. Die Session-Zeile ist wie vorgegeben.

Sonst wie geplant. `visibleToastTexts`-Entdopplung, Positionierung und Fokus folgen dem Plan.

## Zwischenstand bis Welle 2

- `archive.js` und `task/dialog.js` rufen `reattachToastRegion` noch nicht auf (Pläne 07 und 09). Bis dahin verschwindet ein Toast im Dialog, wenn der Inhalt neu gerendert wird; er erscheint beim nächsten Toast oder beim Schließen wieder.
- Der Lösch-Toast im Archiv wandert beim Schließen mit totem "Rückgängig" nach `#toasts`, bis Plan 09 `closeWithDialog: true` setzt.
- Die Styles für `.dialog-notice` und `.dialog .toast-region` sowie der Schlüssel `server.error.read` kommen aus Plan 04.

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: src/ui/modal.js, src/ui/busy.js, test/unit/busy.test.mjs
- Commits vorhanden: 7f97a0a, 11b47a1, 0ca50ea
