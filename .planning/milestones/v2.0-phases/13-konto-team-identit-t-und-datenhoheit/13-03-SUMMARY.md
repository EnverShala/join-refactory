---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 03
subsystem: ui
tags: [notify, dialog, resizeobserver, a11y, wcag-2411]

requires:
  - phase: 12
    provides: notify.js, Fremd-Hinweise in Task- und Kontakt-Dialog
provides:
  - computeNoticeShift und Positionsausgleich beim Einfügen, Füllen und Entfernen des Dialog-Hinweises
  - dialog-metrics.js mit --dialog-foot-h und --notice-h
  - tone 'danger' für notify-Aktionen
affects: [13-07, 13-10, 13-12]

tech-stack:
  added: []
  patterns: [lazy import() aus boot-page für Code außerhalb des Seitenbudgets]

key-files:
  created: [src/ui/dialog-metrics.js]
  modified: [src/ui/notify.js, src/app/boot-page.js, src/task/dialog.js, src/app/contacts/controller.js, test/unit/notify.test.mjs, test/unit/budget.test.mjs]

key-decisions:
  - "Ohne Scrollweg des Dialogs wird die Unterkante des sticky Hinweises nicht berücksichtigt (er kann dann nichts verdecken)"
  - "Die Unterkante wird aus der Klebeposition berechnet (Dialog-Oberkante plus top plus Höhe), nicht aus der Lage vor dem Scrollen"
  - "dialog-metrics beobachtet zusätzlich den Dialog selbst, damit ein Wechsel der Fensterhöhe (Fuß sticky oder statisch) erfasst wird"

requirements-completed: [SYNC-02, ACC-07]

duration: ca. 10min
completed: 2026-12-29
---

# Phase 13 Plan 03: Hinweis ohne Layout-Sprung und Dialog-Messung Summary

**Der Dialog-Hinweis hält das fokussierte Feld rechnerisch an seiner Position, der Verlust-Satz steht sofort im Fremd-Hinweis, und Fuß- und Hinweishöhe werden per ResizeObserver am Dialog gemessen.**

## Performance

- **Duration:** ca. 10 min
- **Completed:** 2026-12-29
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments

- `computeNoticeShift` (DOM-frei, mit Unit-Tests) gleicht die Verschiebung über `scrollTop` aus, den Rest über `--notice-shift`. In diesem Fall gibt es kein `scrollIntoView`.
- `appendNoticeText`, `watchFirstInput` und `awaitingHint` sind entfernt.
- `dialog-metrics.js` wird lazy aus `boot-page.js` geladen und erfasst auch Dialoge, die beim Laden schon offen sind.

## Task Commits

1. **Task 1 (RED):** `e8f6581` (test)
2. **Task 1 (GREEN):** `5cb463e` (feat)
3. **Task 2:** `092c130` (feat)

## Budgets

Gemessen in B gzip mit CRLF-Checkout.

| Seite | Messwert | Grenze alt | Grenze neu |
|---|---|---|---|
| board.html | 139912 | 136 KB | 138 KB |
| contacts.html | 75992 | 74 KB | 76 KB |
| dashboard.html | 63710 | 62 KB | 64 KB |
| login.html | 63660 | 62 KB | 64 KB |

Unverändert und im Budget: settings.html 61372 (nur 68 B Reserve bei 60 KB, für spätere Pläne relevant), signup.html 66100, index.html 16956. board.html hat jetzt 1400 B Reserve für 13-07.

## Verifikation

- Unit-Tests: 723 bestanden, 0 fehlgeschlagen; `npm run lint` ohne Befund.
- `test/e2e/server-notices.spec.js`: 8/8 bestanden.
- `test/e2e-server/conflict.spec.js`: 25/25 bestanden.

## Deviations from Plan

- Die im Plan vorgesehenen DOM-Tests für `tone` entfallen, weil die Unit-Tests kein Fake-DOM nutzen (vom Plan so vorgesehen).
- Vier JS-Budgets wurden angehoben (siehe Tabelle). Der neue Code in `notify.js` liegt im statischen Graphen und ließ sich nicht sinnvoll so weit kürzen.

Sonst keine Abweichungen.

## Offen für Folgepläne

- Die CSS-Regel `.dialog { translate: 0 var(--notice-shift, 0px); }` und `scroll-padding-block-end: var(--dialog-foot-h)` fehlen noch (Plan 13-10). Bis dahin wirkt der Rest-Versatz nicht; der Ausgleich über `scrollTop` wirkt bereits.
- Die sichtbare Abnahme (höchstens 4 px, Feld nicht verdeckt) ist noch nicht im Browser gemessen (Plan 13-10).
- `reattachDialogMetrics` ist exportiert, wird aber nicht aufgerufen: der MutationObserver verbindet nach `replaceChildren` selbst neu.

## TDD Gate Compliance

RED (`e8f6581`) liegt vor GREEN (`5cb463e`).

## Self-Check: PASSED

`src/ui/dialog-metrics.js` vorhanden; Commits `e8f6581`, `5cb463e`, `092c130` im Log.
