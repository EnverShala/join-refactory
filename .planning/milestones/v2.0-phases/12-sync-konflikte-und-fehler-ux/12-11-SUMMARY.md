---
phase: 12-sync-konflikte-und-fehler-ux
plan: 11
subsystem: ui
tags: [sync, a11y, banner, popover, einstellungen, e2e]
requires:
  - phase: 12-sync-konflikte-und-fehler-ux (Plan 10)
    provides: "createSync mit status, success, enabledchange, refresh() und setEnabled()"
  - phase: 12-sync-konflikte-und-fehler-ux (Plan 04)
    provides: "sync.*-Texte und Styles"
provides:
  - "initSyncStatus (src/app/sync-status.js): Banner, Statuszeile, Popover, Jetzt aktualisieren"
  - "readAutoRefresh, setAutoRefresh, onAutoRefreshChange (src/app/prefs.js, Schlüssel join.autoRefresh)"
  - "Einstellung Automatisch aktualisieren für Server-Konten"
affects: [12-12, 12-13]
tech-stack:
  added: []
  patterns:
    - "Banner-Ansage wartet, solange ein modaler Dialog offen ist, und entfällt, wenn der Zustand dann nicht mehr gilt"
key-files:
  created:
    - src/app/sync-status.js
    - test/e2e-server/sync-errors.spec.js
  modified:
    - src/app/prefs.js
    - src/pages/settings.js
    - src/pages/board.js
    - src/pages/contacts.js
    - src/pages/dashboard.js
    - board.html
    - contacts.html
    - dashboard.html
    - settings.html
    - styles/components/sync.css
    - test/unit/budget.test.mjs
key-decisions:
  - "Banner und Ansage werden während einer Geste gemeinsam zurückgestellt und nach moveidle nachgeholt"
  - "Die Retry-After-Sperre gilt für alle Jetzt-aktualisieren-Buttons, nicht nur für den im Banner"
  - "Läuft Jetzt aktualisieren, wird die Entwarnung eingereiht, damit die Ansage Daten neu geladen sie nicht verdrängt"
  - "Bei ausgeschalteter Automatik bleibt der einmalige Start-Cursor beim Laden (D-03); danach kein Abruf"
requirements-completed: [SYNC-06, SYNC-05]
completed: 2026-12-29
---

# Phase 12 Plan 11: Sync- und Fehler-UX Summary

**Im Servermodus zeigen Board, Kontakte und Übersicht den Verbindungszustand als Banner und Statuszeile, laden auf Knopfdruck neu und lassen die automatische Aktualisierung abschalten, auch tabübergreifend.**

## Tasks

| Task | Inhalt | Commit |
|------|--------|--------|
| 1 | Präferenz, verborgenes Markup, Einstellung | `027cf51` |
| 2 | `sync-status.js`, Seitenverdrahtung, Budgetvermerk | `85d76de` |
| - | Korrektur Banner-Icon | `a401c89` |
| 3 | `sync-errors.spec.js` | `057645e`, `cdc7ab6` |

## Verifikation

- `npm run lint`: grün
- `npm run contrast`: 734 Prüfungen, alle AA
- `npm run test:unit`: 699 von 699
- `npm run test:server:full`: 406 von 406
- Server-E2E, einzeln mit einem Worker: `sync-errors` 11, `sync` 7, `sync-busy` 10, alle grün
- Screenshots Board bei 1280 und 375 px sowie Kontakte und Übersicht angesehen (helles Theme)
- Die statische E2E-Suite und die übrigen Server-Specs liefen nicht (Aufgabe des Orchestrators)

**Nicht geprüft:** Zurückstellen des Banners während eines Drags, Ablauf der Retry-After-Sperre, dunkles Theme, Forced Colors, Screenreader (NVDA, VoiceOver), axe für Banner und offenes Popover.

## Budgets (B gzip, CRLF-Checkout)

Keine Anhebung nötig; Vermerk "Phase 12-11" in `budget.test.mjs`.

| Seite | Messwert | Budget |
|-------|----------|--------|
| board | 136490 | 134 KB (137216) |
| contacts | 74722 | 74 KB (75776) |
| dashboard | 62510 | 62 KB (63488) |
| index | 15838 | 17 KB (17408) |
| login | 62460 | 62 KB (63488) |
| settings | 60172 | 60 KB (61440) |
| signup | 64900 | 65 KB (66560) |

Gemessen vor der CSS-Korrektur; das CSS-Budget besteht auch danach.

## Deviations from Plan

**1. [Rule 1 - Bug] Banner-Icon schrumpfte bei 375 px**
- **Found during:** Sichtprüfung nach Task 3
- **Issue:** Bei umbrechendem Text wurde das Icon im Banner zusammengedrückt.
- **Fix:** `.sync-banner [data-banner-icon]` mit `flex: none` in `styles/components/sync.css` (nicht in `files_modified`).
- **Commit:** `a401c89`

**2. [Rule 1 - Bug] Lint-Fehler in der neuen Spec**
- `sessionStorage` war doppelt als global deklariert; der Lint-Test der Unit-Suite war dadurch rot.
- **Commit:** `cdc7ab6`

**3. Zusätzliche E2E-Fälle**
- Zurückgehaltene Ansage bei offenem Dialog, Banner-Button mit Fokuswechsel, Übersicht ohne Automatik mit Fokus auf der `h1`.

## Known Stubs

Keine.

## Self-Check: PASSED

`src/app/sync-status.js` und `test/e2e-server/sync-errors.spec.js` vorhanden; Commits `027cf51`, `85d76de`, `a401c89`, `057645e`, `cdc7ab6` in `git log`.
