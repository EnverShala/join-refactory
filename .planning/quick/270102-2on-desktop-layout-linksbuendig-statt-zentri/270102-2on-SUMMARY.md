---
phase: quick-270102-2on
plan: 01
subsystem: layout
tags: [desktop, layout, css, header]
requires: []
provides: [page-inset-token, desktop-linksbuendig]
affects: [styles/components/shell.css, styles/components/board.css, styles/legal.css]
tech-stack:
  added: []
  patterns: [gemeinsames Token --page-inset für Seiten-Padding und Header-Innenabstand, Override nur im Shell-Kontext .app > main]
key-files:
  created:
    - .planning/quick/270102-2on-desktop-layout-linksbuendig-statt-zentri/shots.mjs
  modified:
    - styles/10-tokens.css
    - styles/30-layout.css
    - styles/components/shell.css
    - styles/components/board.css
    - styles/legal.css
    - test/e2e/layout.spec.js
decisions:
  - "App-Seiten ab Desktop linksbündig über .app > main { margin-inline: 0 }; .page selbst bleibt zentriert (Auth, Index, Styleguide)"
  - "Header-Innenabstand calc(var(--page-inset) - 1px), so fluchtet der Header-Inhalt trotz 1-px-Rand mit dem Seiteninhalt"
  - "Board ohne 1200-px-Grenze (.app > main:has(> .board)), Übersicht und Kontakte bleiben bei max. 1200 px"
metrics:
  duration: ca. 25 min
  completed: 2027-01-02
---

# Quick 270102-2on: Desktop-Layout linksbündig statt zentriert – Summary

Ab Desktop-Breite beginnen Board, Übersicht, Kontakte und Einstellungen direkt rechts neben der Seitenleiste. Das Board nutzt die volle Breite, und der Header-Inhalt fluchtet über das neue Token `--page-inset` (32 px) mit dem Seiteninhalt. Hilfe und Rechtstexte stehen linksbündig und behalten die 72ch-Zeilenlänge. Die Änderung ist reines CSS, Mobil und Auth-Seiten bleiben unverändert.

## Commits

| Task | Commit | Inhalt |
|------|--------|--------|
| 1 | b4712c7 | CSS: Token, Shell-Main linksbündig, Header-Padding, Board volle Breite, legal.css ohne Auto-Margin |
| 2 | ccdbf0e | E2E-Regressionstest in layout.spec.js, Screenshot-Skript shots.mjs |
| 3 | – | Abnahme, keine Korrekturen nötig |

## CSS-Budget (gzip, CRLF-Checkout)

| Seite | vorher | nachher | Budget |
|-------|--------|---------|--------|
| App-Seiten (board, contacts, dashboard, index, login, signup) | 29752 | 29817 | 29952 |
| settings.html | 30755 | 30820 | 30848 |
| Hilfe/Rechtstexte | 5310 | 5310 | 20480 |

Keine Budget-Anhebung und kein Verschlanken nötig.

## Tests

- `npm run test:fast`: 821 von 824 grün. Die 3 roten Tests sind die bekannten JS-Budgetfehler (contacts, dashboard, settings), die nur lokal unter Windows wegen CRLF auftreten. Die Änderung hat sie nicht verursacht.
- E2E (Edge, 18 Specs: layout, shell, shell-glass, mobile-shell, header-autohide, board, board-mobile, board-touch-scroll, board-settled, dashboard, glanz-dashboard, contacts, settings, legal, reflow-320, keyboard-flow, cls, pwa-shell): **185 passed**. Das schließt den neuen Desktop-Test und den unveränderten Auth-Footer-Zentrierungstest ein.

## Screenshots (nicht committet, zusammen ca. 2,2 MB, liegen im Quick-Ordner)

board-1440.png, board-1920.png, dashboard-1440.png, dashboard-1920.png, contacts-1440.png, contacts-1920.png

Bewertung nach Sichtung:
- Der Inhalt beginnt direkt rechts neben der Seitenleiste (Überschrift bei etwa x = 296). Links bleibt keine leere Fläche mehr.
- Der Header-Inhalt (Gastmodus-Chip) beginnt auf derselben Kante wie die Seitenüberschrift.
- Das Board reicht bei 1920 px bis zum rechten Rand (Toolbar und „Spalte hinzufügen“ in voller Breite). Die Übersicht endet bei 1200 px Breite.
- Keine Überlappungen. Die Fußzeilen-Links stehen links im Main.

## Deviations from Plan

- Pro Task committet statt eines Sammelcommits in Task 3 (Vorgabe der Constraints).
- Ein erster Edit-Versuch mit `sed -i` entfernte die CRs. Die Dateien wurden sofort per `git checkout -- <datei>` zurückgesetzt und die Änderungen mit dem Edit-Tool neu gemacht. Die Zeilenenden sind im Commit unverändert CRLF.

## Self-Check: PASSED

- styles/10-tokens.css, styles/components/shell.css und styles/30-layout.css enthalten `page-inset`, in styles/legal.css steht kein `margin-inline: auto` mehr.
- Die Commits b4712c7 und ccdbf0e sind vorhanden.
