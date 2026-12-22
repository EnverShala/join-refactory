---
phase: 01-fundament-designsystem-tiefsee
plan: 07
subsystem: ui
tags: [vanilla-js, dialog, popover, toast, live-region, xss-safe-dom]
requires:
  - phase: 01-01
    provides: ESLint-Regeln gegen HTML-Sinks
  - phase: 01-04
    provides: i18n (t, fmtDate, fmtNumber, plural, Events) und Präferenzen
provides:
  - XSS-sicherer DOM-Helfer h()/icon()/$/$$
  - Announcer (Live-Region), Dialog, Menü (Popover), Toast
  - Einstieg src/main.js mit Theme-/Sprachansagen und Styleguide-Demos
affects: [01-08, 01-09, 01-10]
tech-stack:
  added: []
  patterns: [h() lehnt style/on*/innerHTML ab, Positionierung per CSSOM setProperty, dauerhafte Live-Regionen]
key-files:
  created:
    - src/ui/dom.js
    - src/ui/announcer.js
    - src/ui/dialog.js
    - src/ui/menu.js
    - src/ui/toast.js
    - src/main.js
    - test/unit/ui-modules.test.mjs
  modified:
    - src/i18n/de.js
    - src/i18n/en.js
key-decisions:
  - "Toast mit Aktion schließt nie automatisch; ohne Aktion mindestens 8 s, Pause bei Hover/Fokus"
  - "Menüposition über CSS-Variablen --menu-top/--menu-left (CSP-konform, kein style-Attribut)"
patterns-established:
  - "Module greifen nur in Funktionen auf document/window zu, Import in Node funktioniert"
requirements-completed: [FND-01, FND-03, FND-06, QLT-04]
duration: 15min
completed: 2026-12-22
---

# Phase 1 Plan 07: UI-Verhaltensmodule Summary

**Native Dialog-, Popover-Menü- und Toast-Module mit XSS-sicherem `h()`-Helfer, Live-Region-Ansagen und verdrahtetem Einstieg `src/main.js`.**

## Aufgaben

1. dom.js und announcer.js plus Node-Test: 8176e01
2. dialog.js, menu.js, toast.js: 44c0247
3. main.js und Schlüssel `toast.restored` (DE/EN): 845b237

## Ergebnis

- `h()` wirft bei `style`, `on*`, `innerHTML`, `outerHTML`, `srcdoc`; `icon()` prüft den Namen per Regex.
- Dialog: `showModal()`, Fokus-Rückgabe an den Auslöser über `WeakMap`, kein `closedby`.
- Menü: `computeMenuPosition` (rein, getestet) mit Flip nach oben und Viewport-Begrenzung, ID-Regex gegen Selektor-Injection.
- Toast: `MIN_DURATION = 8000`, `MAX_TOASTS = 3`, `ResizeObserver` setzt `--toast-stack-h`.
- `npm run test:fast`: 85 Tests grün (10 neu), ESLint und `check-deps` grün.

## Deviations from Plan

None - plan executed exactly as written. Browser-Verhalten (Fokus, Esc, Timer, Position) wird laut Plan in 01-09/01-10 per Playwright geprüft.

## Known Stubs

Keine.

## Self-Check: PASSED

Alle Dateien vorhanden, Commits 8176e01, 44c0247, 845b237 im Log.
