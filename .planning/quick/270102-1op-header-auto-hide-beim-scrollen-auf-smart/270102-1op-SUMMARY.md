---
phase: quick-270102-1op
plan: 01
subsystem: shell
tags: [mobile, a11y, header, scroll, css]
requires: []
provides: [header-autohide]
affects: [src/app/boot-page.js, styles/components/shell.css]
tech-stack:
  added: []
  patterns: [Attribut-Schalter data-head an documentElement, CSS animiert nur transform, Lazy-import() außerhalb des Seitenbudgets]
key-files:
  created:
    - src/ui/header-autohide.js
    - test/unit/header-autohide.test.mjs
    - test/e2e/header-autohide.spec.js
  modified:
    - src/app/boot-page.js
    - styles/components/shell.css
    - styles/components/dialog.css
    - styles/components/task-dialog.css
    - styles/components/card.css
    - test/e2e/mobile-shell.spec.js
    - .planning/MORNING-CHECKS.md
decisions:
  - "Header-Auto-Hide mobil (<= 860 px): 10 px runter blendet aus, 4 px hoch blendet ein, ganz oben immer sichtbar"
  - "2.4.11: ausgeblendet scroll-padding nur Abstand plus Safe-Area; Fokus außerhalb des Headers friert den Zustand bis scrollend bzw. 300 ms Ruhe ein"
  - "Budget ohne Anhebung: Kommentare gekürzt (JS settings netto -21 B, CSS netto -48 B gzip)"
metrics:
  duration: ca. 45 min
  completed: 2027-01-02
---

# Quick 270102-1op: Header-Auto-Hide beim Scrollen auf dem Smartphone Summary

Der Header gleitet auf dem Smartphone beim Runterscrollen per `transform` weg. Das erledigt ein lazy geladenes Modul, das nur `data-head="hidden"` schaltet. Fokus- und Popover-Sperre, scroll-padding passend zum sichtbaren Header (2.4.11) und reduced motion sind eingebaut. Kein Budget wurde angehoben.

## Tasks

| Task | Name | Commit |
|------|------|--------|
| 1 (RED) | Unit-Test nextHidden() | 574736f |
| 1 (GREEN) | header-autohide.js, Lazy-Import, Kommentar gekürzt | 5ca9632 |
| 2 | CSS: transform, Maske, scroll-padding, Kommentare gekürzt | 222675f |
| 3 | E2E-Spec, mobile-shell angepasst, MORNING-CHECKS E-46 | 4f95b96 |

## Budget (B gzip, frischer CRLF-Checkout im Worktree)

- JS: settings 61568 auf 61547, contacts 79177 auf 79156, dashboard 67931 auf 67910 (netto -21 B)
- CSS: App-Seiten 29800 auf 29752, settings 30803 auf 30755 (netto -48 B)
- Keine Anhebung, `test/unit/budget.test.mjs` unverändert.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] mobile-shell.spec.js maß die Shell während bzw. nach dem Ausblenden**
- **Found during:** Task 3 (Abnahme)
- **Issue:** Der G2-Test las die Maskenhöhe per getComputedStyle ohne transform, und der Header war nach `scrollTo(0, 300)` ausgeblendet. B und G maßen während der 150-ms-Gleitanimation und waren dadurch flaky.
- **Fix:** `fade()` rechnet jetzt die translateY-Verschiebung ein. Der neue Helfer `settled()` wartet zwei Frames und das Ende der transform-Transition. `addRedFiller()` scrollt ein Stück zurück, damit G die sichtbare Shell prüft. Die Assertions selbst sind unverändert.
- **Files modified:** test/e2e/mobile-shell.spec.js
- **Commit:** 4f95b96

**2. [Rule 3] Stylelint nicht ausführbar**
- Stylelint ist keine Projektabhängigkeit (npx findet keine Konfiguration). Geprüft haben deshalb nur ESLint und die E2E-Geometrie.

## Deferred Issues

- **Vorbestehend:** Im frischen CRLF-Checkout (Basis 8c64f24, vor dieser Änderung) überschreiten settings.html (61568 > 61440), contacts.html (79177 > 79136) und dashboard.html (67931 > 67840) das JS-Budget. Mit einem LF-Checkout wie in CI sind alle grün (settings 61100). Die Messwerte in budget.test.mjs und E-43/E-45 stammen offenbar aus einem Arbeitsbaum mit teilweise LF-Dateien. Diese Änderung senkt alle drei Werte. Die Messbasis ist in E-46 zur Klärung notiert.
- Die Server-Tests wurden übersprungen, weil server/node_modules im Worktree fehlt. Der Server ist von dieser Änderung nicht berührt.

## Abnahme

- `npm run test:fast`: Lint, Kontrast (1706 AA) und Deps grün. Unit 821/824 (nur die drei vorbestehenden Budget-Fälle). Server-Tests übersprungen.
- `node --test test/unit/header-autohide.test.mjs`: 4/4
- Edge: header-autohide (6 Tests, 3 Wiederholungen grün), mobile-shell (11 Tests, 3 Wiederholungen grün), iphone-design, iphone-touch, shell-glass, keyboard-flow, pwa-shell, cls, reduced-motion und board-touch-scroll grün

## Known Stubs

Keine.

## Self-Check: PASSED

- FOUND: src/ui/header-autohide.js, test/unit/header-autohide.test.mjs, test/e2e/header-autohide.spec.js
- FOUND: 574736f, 5ca9632, 222675f, 4f95b96
