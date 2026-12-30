---
phase: 14-h-rtung-und-abnahme
plan: 10
subsystem: ui-accessibility
tags: [dialog, wcag-2.4.11, scroll-margin, playwright]
requires: ["14-01"]
provides:
  - "revealInDialog(el) in src/ui/dialog-metrics.js (für 14-16)"
  - "test/e2e-server/dialog-errors.spec.js mit expectAboveFooter (Import-Fälle folgen in 14-16)"
affects: [account-delete-dialog, dialog-css]
key-files:
  created:
    - test/e2e-server/dialog-errors.spec.js
  modified:
    - src/ui/dialog-metrics.js
    - src/app/account-delete-server.js
    - styles/components/dialog.css
decisions:
  - "Export-Knopf im Dialog bekommt scroll-margin-block var(--space-md) statt 8 px, weil der Hover-Versatz (2 px) sonst den Mindestabstand unterschreitet"
  - "Die Spec lässt beim Abstand zum Fuß 1 px Spielraum für gebrochene Layoutmaße (GAP = 7)"
requirements: [ACC-07]
metrics:
  tasks: 2
  completed: 2026-12-30
---

# Phase 14 Plan 10: Dialog-Fehler über dem klebenden Fuß Summary

Fehler im Konto-löschen-Dialog werden jetzt per `revealInDialog` mit synchron gemessener Fußhöhe über den klebenden Fuß geholt; nach 429, 500 und Netzabbruch steht der Fokus auf dem Passwortfeld (Blocker 13-1 behoben, WCAG 2.4.11).

## Umgesetzt

| Task | Inhalt | Commit |
| ---- | ------ | ------ |
| 1 | `revealInDialog(el)`, Löschdialog (Feldfehler, Fehlerbox, Export-Knopf), `scroll-margin-block`, 16 px nach dem Dialog-Hinweis | 4e4472a |
| 2 | `dialog-errors.spec.js` (3 Viewports, DE und EN) und Abstandskorrektur am Export-Knopf | 61ea8a7 |

## Nachweis

- `npm run lint` ohne Befund; `ui-modules`, `css-rules`, `budget`: 34 bestanden, 0 fehlgeschlagen.
- `dialog-errors.spec.js`, `account-delete.spec.js`, `dialog-small.spec.js`: 24 von 24 grün (1 Worker).
- `dialog-errors.spec.js` mit `--repeat-each=8`: 64 von 64 grün.
- Gegenprobe: mit abgeschaltetem `revealInDialog` schlägt die Spec bei 320x568 fehl (Unterkante 629 px bei 568 px Viewporthöhe). Gegen den Stand vor dem Plan scheitert sie bereits am fehlenden Fokus.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Export-Knopf hatte gelegentlich nur 1 px bzw. 6 px Abstand zum Fuß**
- **Gefunden bei:** Task 2.
- **Ursache:** Erstens galt `scroll-margin-block` laut Plan nur für Fehlerbox und Feld (1 px Abstand). Zweitens hebt sich ein sekundärer Button beim Hover um 2 px; `scrollIntoView` rechnet mit der angehobenen Lage, danach sinkt der Knopf zurück (6 px, nur gelegentlich).
- **Fix:** eigene Regel `.dialog [data-action="export"] { scroll-margin-block: var(--space-md); }`. Kein neuer Token.
- **Dateien:** styles/components/dialog.css
- **Commit:** 61ea8a7

### Sonstiges

- Die Playwright-Läufe liefen mit `--workers=1` (Konfiguration der Server-E2E).
- Co-Autor-Zeile der Commits: Der Auftrag verlangte „Claude Opus 5.5“, die Harness-Vorgabe „Claude Sonnet 5.6“. Ausgeführt hat Sonnet 5.6, deshalb steht diese Zeile in den Commits.

## Known Stubs

Keine.

## Für MORNING-CHECKS

- Entscheidung: Der Export-Knopf im Löschdialog hat nach dem Scrollen 14 bis 16 px Abstand zum Fuß statt 8 px (Grund oben).
- Manuell prüfen: Konto-löschen-Dialog bei 320x568 mit NVDA bzw. VoiceOver; nach einem 429 darf nur die Meldung der Fehlerbox angesagt werden (dazu der Fokuswechsel auf das Passwortfeld).
- Co-Autor-Zeile der Commits von 14-10 nennt Sonnet 5.6 (siehe oben). Falls eine einheitliche Zeile gewünscht ist, bitte entscheiden.

## Self-Check: PASSED

- FOUND: test/e2e-server/dialog-errors.spec.js
- FOUND: 4e4472a, 61ea8a7
