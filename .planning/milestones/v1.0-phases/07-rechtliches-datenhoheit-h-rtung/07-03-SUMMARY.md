---
phase: 07-rechtliches-datenhoheit-h-rtung
plan: 03
subsystem: legal-static-pages
tags: [serve, i18n, legal, imprint, a11y]
requires: []
provides:
  - "pickLang und Sprachaushandlung im Dev-Server (imprint|privacy|accessibility|help)"
  - "styles/legal.css und Impressum-Template DE/EN (data-lang-fixed)"
  - "tools/check-placeholders.mjs (--release = Exit 1)"
affects: [07-04, 07-05]
tech-stack:
  added: []
  patterns: ["statische sprachfeste Seiten ohne JS außer theme-init", "Server-Aushandlung per Accept-Language, kein Cookie, keine IP"]
key-files:
  created: [styles/legal.css, imprint.de.html, imprint.en.html, test/unit/legal-pages.test.mjs, tools/check-placeholders.mjs]
  modified: [scripts/serve.mjs, src/boot/theme-init.js, test/unit/serve.test.mjs, test/unit/theme-init.test.mjs, test/unit/html-rules.test.mjs, test/unit/shell-markup.test.mjs, test/unit/css-rules.test.mjs]
  removed: [imprint.html]
decisions:
  - "Sprachrouting greift pro Seite erst, wenn <name>.de.html existiert (Übergang, damit /privacy und /help bis 07-04/07-05 nicht 404 liefern)"
metrics:
  tasks: 2
  completed: 2026-12-23
---

# Phase 7 Plan 03: Statische Seiten, Sprachaushandlung, Impressum Summary

Dev-Server wählt per `Accept-Language` (q-Werte, Standard DE) die Fassung von `/imprint`; Impressum DE/EN ist als sprachfestes Template ohne JS lesbar und enthält nur markierte Platzhalter.

## Ergebnis
- `pickLang` (linear, Header auf 256 Zeichen gekürzt), `/imprint` mit `Vary` und `Content-Language`, `/imprint.de|en` direkt, `.html`-Varianten per 301, `.fr` und `.en.css` 404. Alle Sicherheits-Header unverändert.
- `theme-init.js` lässt `lang` bei `data-lang-fixed` unangetastet, Theme und Dichte gelten weiter.
- `legal.css` (Layer `components`, nur Token-Werte, Forced-Colors, Druck), `imprint.de/en.html`, `legal-pages.test.mjs`, `check-placeholders.mjs` (12 Treffer, `--release` Exit 1).
- Tests: 422 Unit grün, Lint und Kontrast grün, Playwright network/layout/a11y 179 grün.

## Deviations from Plan

**1. [Rule 3 - Blocking] Sprachrouting nur wenn `<name>.de.html` existiert.** Ohne diese Bedingung hätten `/privacy` und `/help` sofort 404 geliefert und bestehende E2E-Tests gebrochen, weil deren Sprachfassungen erst in 07-04/07-05 entstehen. Die ALLOW-Liste behält `help|privacy` im Altmuster, bis die Dateien da sind.

**2. [Rule 3 - Blocking] `css-rules.test.mjs` angepasst.** `legal.css` liegt direkt in `styles/` und hat keinen Präfix; `expectedLayer` ordnet es nun `components` zu.

**3. Klassen `legal-skip`, `legal-icon`, `legal-brand` statt `skip`, `icon`, `brand`.** Die statischen Seiten laden `index.css` (Utilities) bewusst nicht; `html-rules` akzeptiert daher `(legal-)?skip`.

## Offen
- Neue Farbpaare (Platzhalter, Hinweisbox, Footer-Links) sind noch nicht im Kontrast-Manifest (UI-SPEC verlangt es); in MORNING-CHECKS vermerkt.
- Footer-Ziele `/privacy.*`, `/accessibility.*`, `/help.*` sind bis 07-04/07-05 404 (im Plan akzeptiert).

## Known Stubs
Platzhalter `[NAME]`, `[ADRESSE]` usw. im Impressum sind beabsichtigt (keine Betreiberdaten erfunden); `check-placeholders --release` ist das Gate vor Veröffentlichung.

## Self-Check: PASSED
Dateien vorhanden, Commits 8e1d3b8 und b8dd16c.
