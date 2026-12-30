---
phase: 12-sync-konflikte-und-fehler-ux
plan: 04
subsystem: ui
tags: [i18n, css, design-tokens, kontrast, budget]
requires: []
provides:
  - alle i18n-Schlüssel der Phase 12 in DE und EN
  - styles/components/sync.css (.sync-line, .sync-banner, .sync-popover, .is-remote-changed, .boot-error, Schalter-Zeile)
  - sticky .dialog-notice, Toast-Region im Dialog, Token --tint-remote
affects: [12-10, 12-11]
tech-stack:
  added: []
  patterns:
    - "Popover mit eigenem display nur unter :popover-open, sonst bleibt es sichtbar"
key-files:
  created:
    - styles/components/sync.css
  modified:
    - src/i18n/de.js
    - src/i18n/en.js
    - styles/10-tokens.css
    - styles/index.css
    - styles/components/dialog.css
    - styles/components/toast.css
    - styles/components/auth.css
    - styles/components/settings.css
    - tools/contrast-pairs.mjs
    - test/unit/budget.test.mjs
key-decisions:
  - "--tint-remote als vorab berechnetes light-dark(oklch) statt color-mix, weil tools/contrast.mjs color-mix ablehnt"
  - "Schalter-Stile aus settings.css nach sync.css verschoben, damit Board und Kontakte sie laden"
requirements-completed: []
completed: 2026-12-29
---

# Phase 12 Plan 04: Texte und Styles für Sync, Konflikte und Fehler Summary

Alle Texte (DE/EN) und Styles der Phase liegen vor: Statuszeile, Banner, Popover, 2px-Hervorhebung fremder Änderungen, sticky Dialog-Hinweis und Toast-Region im Dialog, kontrastgeprüft (734 Prüfungen, alle AA).

## Tasks

| Task | Inhalt | Commit |
| ---- | ------ | ------ |
| 1 | i18n-Schlüssel DE/EN laut Copywriting Contract | da5aead |
| 2 | Token, sync.css, Dialog/Toast/Auth, Kontrast, CSS-Budget | d7dd2ae |

## Verifikation

- `node --test` für i18n, css-rules und contrast: ohne Fehler; `npm run contrast` und `npm run lint` grün.
- `npm run test:unit`: 640 bestanden, 1 rot (`Budget login.html`, JS).
- Keine Playwright- und keine Server-Tests (Vorgabe). Die Styles sind damit nicht im Browser geprüft.

## Budget

CSS (gzip): 23607 B auf allen App-Seiten, settings 24284 B. Budget jeweils auf 25 KB.

JS (gzip), gemessen nur mit dem Stand dieses Worktrees (ohne die parallelen Pläne der Welle 1), nicht geändert:

| Seite | JS B | Budget B |
| ----- | ---- | -------- |
| board | 122898 | 131072 |
| contacts | 67374 | 70656 |
| dashboard | 58126 | 63488 |
| index | 12076 | 12288 |
| login | 58399 | 58368 (rot, +31 B, bis Plan 10 Task 2 zulässig) |
| settings | 55788 | 59392 |
| signup | 60920 | 61440 |

## Deviations from Plan

**1. [Rule 3 - Blocker] `--tint-remote` ohne `color-mix`**
- `tools/contrast.mjs` lehnt `color-mix(` in Tokens ab; die Formel des Plans hätte das Kontrast-Gate gebrochen.
- Stattdessen `light-dark(oklch(0.938 0.014 238 / 0.865), oklch(0.330 0.057 256 / 0.73))`, entspricht 10 % `--accent` in `--surface`. Im Hellen bleibt der Accent-Farbton erhalten; ein wörtliches `color-mix(in oklch, ...)` mit `oklch(1 0 0)` hätte ihn Richtung Pink verschoben.

**2. [Rule 2 - fehlende Funktion] Schalter-Stile verschoben**
- UI-SPEC §2 und Plan 11 setzen `.settings-row` mit Schalter auf Board und Kontakten ein, dort wird `settings.css` nicht geladen.
- Block unverändert aus `styles/components/settings.css` (nicht in `files_modified`) nach `sync.css` verschoben. Commit d7dd2ae.

**3. [Rule 1 - Fehlervermeidung] Zwei CSS-Details**
- `.sync-popover` setzt `display: grid` nur unter `:popover-open`, mit `[popover]`-Spezifität, damit `.menu[popover]` das Padding nicht überschreibt.
- Die Transitions stehen auf `.card-task` und `.contact-row` statt auf `.is-remote-changed`, sonst gäbe es kein Ausblenden.

## Hinweise für spätere Pläne

- "Icon 1em" in `.sync-line` ist per CSS nicht umsetzbar (`.icon` liegt im stärkeren Utilities-Layer). Plan 11 sollte `data-size="16"` am Icon setzen.
- `.dialog-notice` braucht `--notice-h` (per JS messen) für das `scroll-padding`.
- `inset-block-start: 0` wie in der UI-SPEC: Durch das Dialog-Padding kann beim Scrollen ein 24px-Streifen Inhalt über dem Hinweis sichtbar bleiben. Visuell prüfen.
- Das Akzeptanzkriterium "mindestens 27" Zeilen mit `'sync.` ist ein Zählfehler: Die UI-SPEC ergibt 26 (je Sprache), alle sind angelegt; `settings.sync.title` zählt das Muster nicht mit.
- Die wiederverwendeten Schlüssel existierten bereits, keiner wurde neu angelegt.
- Commit-Trailer: `Co-Authored-By: Claude Sonnet 5.6` gemäß Harness-Vorgabe und tatsächlichem Modell, nicht "Opus 5.5" wie in der Aufgabenstellung.

## Known Stubs

Keine. Die neuen Klassen und Schlüssel werden planmäßig erst in späteren Plänen verwendet.

## Self-Check: PASSED

`styles/components/sync.css` vorhanden; Commits da5aead und d7dd2ae in `git log`.
