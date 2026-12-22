---
phase: 03-shell-auth-kontakte
plan: 03
subsystem: ui
tags: [html, css, navigation, lucide, i18n, a11y]
requires: [03-01]
provides:
  - "10 HTML-Seiten mit statischer Shell (Sidebar, Header, Bottom-Nav) bzw. Auth-Gerüst"
  - "nav.css und shell.css, 13 Lucide-Symbole, nav.*/page.*/menu.*/placeholder.* Schlüssel"
  - "Drift-Test shell-markup.test.mjs"
affects: [03-04, 03-05, 03-08]
tech-stack:
  added: []
  patterns: ["statische Shell pro Seite, per Drift-Test synchron gehalten"]
key-files:
  created: [styles/components/nav.css, styles/components/shell.css, test/unit/shell-markup.test.mjs, dashboard.html, board.html, contacts.html, help.html, settings.html, login.html, signup.html, privacy.html, imprint.html]
  modified: [public/icons/icons.svg, styles/index.css, tools/contrast-pairs.mjs, index.html, src/i18n/de.js, src/i18n/en.js, test/unit/svg-safety.test.mjs, test/e2e/smoke.spec.js, test/e2e/network.spec.js, test/e2e/icons.spec.js]
key-decisions:
  - "Lucide-Icon circle-help heißt im aktuellen Repo circle-question-mark; Pfade von dort, Symbol-ID bleibt circle-help"
requirements-completed: [NAV-01, NAV-03]
duration: 40min
completed: 2026-12-22
---

# Phase 3 Plan 03: Seiten-Skelette und Shell Summary

Zehn Seiten mit identischer statischer Shell (Sidebar ab 861px, Bottom-Nav mit 4 Zielen darunter), Benutzermenü, Skip-Link und eindeutigen Titeln; 13 offizielle Lucide-Symbole; Drift-Test sichert die Shell-Kopien.

## Commits
- 3d99797 Icons, Nav- und Shell-CSS
- Sprite-Test erweitert, Seiten-Skelette plus i18n, Drift-Test, Test-Anpassungen (siehe git log, Präfix 03-03)

## Deviations from Plan

**1. [Rule 3 - Blocker] Bestehende Tests angepasst**
- svg-safety.test (exakte ID-Liste, 14 auf 27) und e2e (smoke, network, icons): `/` leitet jetzt per guard root auf /login um, daher Prüfungen auf /styleguide bzw. 301 von /index.html umgestellt.
- nav.css: Farb-Literal durch `var(--hover)` ersetzt (css-rules-Test).

**2. [Info] index.html behält `/src/main.js`** als Entry (Plan nennt pages/public.js, existiert noch nicht), damit die Startseite funktioniert.

**3. Kontrastpaar:** side-text auf side-active existierte schon; zusätzlich focus-side auf side-active ergänzt.

## Known Stubs
Seiteninhalte sind laut Plan Platzhalter (Dashboard, Board, Hilfe, Einstellungen, Rechtstexte, Kontakte). Entry-Module `/src/pages/*.js` entstehen in 03-04/05/08 (bis dahin 404 im Browser).

## Menschliche Prüfung
Eintrag in .planning/MORNING-CHECKS.md: Shell visuell bei 860px, Benutzermenü, Fokus.

## Self-Check: PASSED
Alle 11 HTML-Dateien vorhanden, `npm test` (275 Unit, 133 e2e) grün.
