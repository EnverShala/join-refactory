---
phase: 03-shell-auth-kontakte
plan: 09
subsystem: qa-gate
tags: [a11y, axe, csp, keyboard, reflow]
requires: [03-08]
provides: [a11y-gate, keyboard-flow.spec.js]
key-files:
  created: [test/e2e/keyboard-flow.spec.js]
  modified: [test/e2e/a11y.spec.js, test/e2e/network.spec.js, test/e2e/layout.spec.js, src/app/shell.js, styles/components/shell.css, board.html, contacts.html, dashboard.html, help.html, imprint.html, login.html, privacy.html, settings.html, signup.html]
requirements-completed: [NAV-01, NAV-02, NAV-03, AUTH-04, AUTH-05, CON-02, CON-03]
metrics:
  completed: 2026-12-23
---

# Phase 3 Plan 09: Qualitäts-Gate Summary

axe über alle neun Phase-3-Seiten (Dunkel/Hell, DE/EN, 320/1280 px) plus Zustände, Netzwerk/CSP, Reflow bei 320 px und ein reiner Tastatur-Komplettablauf mit Hit-Test auf Fokus-Verdeckung (1280 und 375 px).

## Gefundene und behobene Mängel (im Produktcode)
- [Rule 1] axe `label-content-name-mismatch`: Benutzermenü-Trigger hatte aria-label ohne den sichtbaren Namen. Jetzt kein aria-label, stattdessen visually-hidden-Hinweis "Benutzermenü" (shell.js).
- [Rule 1] Alle App-Seiten hatten `<div id="toasts">` ohne Klasse `toast-region` und ohne `role="status" aria-live="polite"`: Toasts waren unstyled und nicht angekündigt. In neun HTML-Seiten korrigiert.
- [Rule 1] Mobil verdeckte die Bottom-Nav die Toast-Aktion "Rückgängig" (2.4.11): Toast-Region sitzt unter 860 px über der Bottom-Nav (shell.css).

## Deviations
- Tests für Seiten mit Daten loggen real als Gast ein (Seeding), sonst würden nur Leerzustände geprüft.
- Verdeckung per elementFromPoint statt Rechteck-Schnitt (Skip-Link und visuell versteckte Radios sind sonst Fehlalarme).

## Verifikation
`npm test`: grün (Unit, Lint, Kontrast, 242 Playwright-Tests). 03-VALIDATION.md auf complete / nyquist_compliant gesetzt.

## Offene manuelle Prüfung
NVDA/VoiceOver, 200 % Zoom, Passwort-Manager, echtes Safari: in MORNING-CHECKS.md.

## Self-Check: PASSED
