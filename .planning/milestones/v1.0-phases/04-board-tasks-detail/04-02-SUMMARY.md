---
phase: 04-board-tasks-detail
plan: 02
subsystem: platform
tags: [csp, toast, icons, i18n]
requires: []
provides: [csp-blob-img, toast-onClose, 8-icons, phase4-i18n-keys]
affects: [04-03, 04-04, 04-05, 04-06, 04-07]
key-files:
  modified: [tools/csp.mjs, "*.html", test/e2e/helpers.js, src/ui/toast.js, public/icons/icons.svg, src/i18n/de.js, src/i18n/en.js, test/unit/svg-safety.test.mjs, test/unit/serve.test.mjs]
  created: [test/unit/toast-close.test.mjs]
key-decisions:
  - "Toast: onClose(reason) mit action|dismiss|timeout|evicted, Guard createOnce, Verdrängung ruft close('evicted')"
  - "Sprite wird von Hand gepflegt (build-icons.mjs erzeugt nur PNGs), Symbole mit Projekt-Strichstärke 1.8"
requirements-completed: [TSK-02, TSK-05, TSK-03]
completed: 2026-12-23
---

# Phase 4 Plan 02: Plattform-Vorarbeiten Summary

CSP erlaubt `img-src 'self' blob:` (Header und alle HTML-Metas), Toasts melden ihr Schließen inklusive Verdrängung, 8 Lucide-Icons im Sprite, komplette Phase-4-Texte in DE und EN.

## Deviations from Plan

1. **[Rule 3] Sprite-Erzeugung:** `npm run icons` erzeugt nur PNGs (und überschrieb icon-512.png, zurückgesetzt). Die 8 Symbole wurden per Skript aus den offiziellen Lucide-SVGs (curl) ins Sprite eingefügt.
2. **[Rule 3] Icon archive-restore:** In Lucide main existiert `archive-restore` nicht mehr, ID bleibt, Pfade stammen vom offiziellen Nachfolger `archive-arrow-up`.
3. **[Rule 1] Bestehende Tests angepasst:** `svg-safety.test.mjs` (35 Symbole) und `serve.test.mjs` (CSP-Konstante mit blob:).
4. Zusätzlich vorhandene Plural-Keys `archive.toast.one/other` statt toastOne/toastMany (pluralKey-Schema).

## Verification

`npm test` siehe Abschluss; Commits: 5a14cd3 (CSP), Toast-Commit, i18n/Icons-Commit.

## Self-Check: PASSED
