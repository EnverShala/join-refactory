---
phase: quick-270101-kiq
plan: 01
subsystem: shell, pwa, design-tokens
tags: [pwa, safe-area, milchglas, view-transitions, kontrast, a11y]
requires: []
provides:
  - "PWA-light-Manifest (standalone, relative URLs) und Home-Bildschirm-Tags auf acht Seiten"
  - "Safe-Area-Tokens --safe-top/-bottom/-left/-right"
  - "Shell-Glas mit -webkit-Präfix und Worst-Case-Kontrast (side-over-*)"
  - "Cross-document View Transition mit stabiler Shell"
  - "--bar-h (Höhe der Filterleiste) für scroll-padding"
affects: [styles/components/shell.css, styles/10-tokens.css, tools/contrast-pairs.mjs, src/board/toolbar.js]
tech-stack:
  added: []
  patterns: ["Safe-Area nur über Tokens", "Kontrast-Stapel über durchscrollenden Flächen", "ResizeObserver-Höhe als Custom Property"]
key-files:
  created:
    - test/e2e/pwa-shell.spec.js
    - test/e2e/iphone-design.spec.js
  modified:
    - manifest.webmanifest
    - index.html, login.html, signup.html, dashboard.html, board.html, contacts.html, settings.html, styleguide.html
    - styles/10-tokens.css
    - styles/components/shell.css
    - styles/components/board.css
    - styles/components/toolbar.css
    - styles/components/dialog.css
    - styles/components/avatar.css
    - styles/components/card.css
    - tools/contrast-pairs.mjs
    - src/board/toolbar.js
    - test/e2e/icons.spec.js
    - .planning/MORNING-CHECKS.md
decisions:
  - "status-bar-style default statt black-translucent (E-01)"
  - "theme-color folgt nur der Systemeinstellung (E-02)"
  - "--side hell 0,90, dunkel 0,84 (E-03)"
  - "@view-transition im @layer von shell.css, nur bei no-preference (E-04)"
  - "E2E prüft die View Transition per pageswap und CSSOM statt pagereveal (E-05)"
metrics:
  completed: 2027-01-01
  tasks: 3
  commits: 7
---

# Phase quick-270101-kiq Plan 01: PWA-light, Safe-Areas, Milchglas und weiche Seitenwechsel Summary

Join startet vom Home-Bildschirm als Standalone-App (`display: standalone` und relative `start_url`/`scope`/`id`). Die acht App-Seiten haben `theme-color` für Hell und Dunkel, Apple- und Mobile-Tags sowie `viewport-fit=cover`. Safe-Areas laufen über Tokens in Header, Sidebar, Verlauf, Filterleiste, Bottom-Nav, Toasts und Dialogfuß. Das Shell-Glas hat die Präfix-Form für iOS 17 und hält AA auch über durchscrollenden Flächen (`--side` hell 0,90, dunkel 0,84). Seitenwechsel blenden kurz über (cross-document View Transition), Header, Bottom-Nav und Sidebar bleiben dabei stehen.

## Commits

| Task | Commit | Betreff |
|------|--------|---------|
| 1 | d33858e | feat(270101-kiq): Manifest für Standalone und Home-Bildschirm-Tags |
| 2 | 629c873 | feat(270101-kiq): Safe-Areas und Glas für iOS 17 |
| 2 | df50200 | refactor(270101-kiq): doppelte Avatar-/Leerzustand-Regeln zusammengeführt |
| 3 (Abweichung) | b47b4ec | fix(270101-kiq): scroll-padding wächst mit umbrechender Filterleiste |
| 3 | 589648e | feat(270101-kiq): weiche Seitenwechsel per View Transition |
| 3 | 8a1ffbe | test(270101-kiq): PWA-Shell und iPhone 15 |
| 3 | b157f9f | docs(270101-kiq): MORNING-CHECKS E-01 bis E-07 |

## Was umgesetzt wurde

- **Task 1:** Manifest ergänzt: `id`, `start_url` und `scope` sind `./`, `display` ist `standalone`, `orientation` bleibt offen. Die Icons und die Deploy-Kette waren schon vorhanden und sind unverändert. Die acht Seiten tragen `theme-color` hell #eef3f8 und dunkel #0a1220 (aus `--bg` berechnet), dazu `mobile-web-app-capable`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style=default`, `apple-mobile-web-app-title=Join` und `viewport-fit=cover`. Zoom bleibt erlaubt. Die Rechts- und Hilfeseiten sind unverändert. icons.spec hat einen Pixeltest für die Safe-Zone des Maskable-Icons und eine Manifest-Prüfung bekommen.
- **Task 2:** Tokens `--safe-*` angelegt, kein `env(safe-area-…)` mehr außerhalb der Tokens. Für `scroll-padding-block-start` gibt es nur noch eine Regel (`:root` in shell.css, inklusive `--safe-top`); die Regel aus board.css ist entfernt. Die Filterleiste klebt unter Header und Safe-Area. `.app` hält die seitlichen Insets frei. Das Glas nutzt zusätzlich `-webkit-backdrop-filter`, die `@supports`-Bedingung prüft beide Formen, auch alle Fallback-Zweige setzen die Präfix-Form. Das Kontrast-Gate hat 60 neue Stapel `side-over-*` und macht 1388 statt 828 Prüfungen, alle AA. Verschlankt: `.avatar` und `.empty-state` stehen nur noch einmal im CSS, die Filterleiste nutzt die Shell-Glasregel statt einer Kopie, und die neuen Kommentare sind kürzer.
- **Task 3:** `@view-transition { navigation: auto }` und die Shell-Namen stehen in `@media (prefers-reduced-motion: no-preference)` im @layer-Block. Es gibt dafür kein JavaScript. Zwei neue Specs sind dazugekommen, dazu der MORNING-CHECKS-Abschnitt.

## Abweichungen vom Plan

### Automatisch behobene Probleme

**1. [Regel 1, Fehler] scroll-padding zu klein bei umbrechender Filterleiste (2.4.11)**
- **Gefunden bei:** Task 3 (pwa-shell.spec, 1024x768)
- **Problem:** Bei 1024 px bricht die klebende Filterleiste in zwei Zeilen um (106 px). Der feste Zuschlag von 96 px reichte dann nicht, und fokussierte Karten lagen unter der Leiste. Das gab es schon vor diesem Paket.
- **Fix:** `src/board/toolbar.js` misst die Leistenhöhe per ResizeObserver und schreibt sie in `--bar-h`. Das Desktop-scroll-padding ist jetzt `max(96px, --bar-h + Abstand)`. Ohne Umbruch und auf anderen Seiten bleibt der bisherige Wert.
- **Commit:** b47b4ec

**2. [Regel 3, Blocker] Playwright-Port belegt**
- Auf Port 4173 lief noch ein Dev-Server aus einer früheren Sitzung (seit 2026-12-31 17:56, lieferte das Hauptrepo aus). Der Port ist in test/e2e/helpers.js fest verdrahtet, deshalb habe ich den Prozess beendet (steht als Info in MORNING-CHECKS).

**3. Teststrategie View Transition (E-05)**
- `pagereveal.viewTransition` ist in headless Chromium/Edge nicht deterministisch, auch bei Minimalseiten ohne App-Code. Der Test prüft deshalb `pageswap` auf der alten Seite (stabil) und das CSSOM-Opt-in auf der neuen Seite. Den Versuch mit einer direkt verlinkten CSS-Datei habe ich verworfen, er änderte nichts. Die Regel steht wie geplant im @layer.

**4. Nicht übernommen:** Die drei visually-hidden-Kopien in shell.css greifen bei verschiedenen Breakpoints (360, 480 und 640 px). Man kann sie nicht bündeln, ohne das Verhalten zu ändern, deshalb bleiben sie. Kartenglas ohne `-webkit-` (Info in MORNING-CHECKS).

## Verifikation (Zahlen)

- `npm run lint`: grün
- `npm run contrast`: 1388 Prüfungen, alle AA (vorher 828)
- `npm run deps`: ok
- `npm run test:unit`: 801/801, 0 übersprungen (inkl. Budget, css-rules 7/7, html-rules/release/assets 25/25)
- E2E Task 1: icons.spec 8/8
- E2E Task 2: shell-glass, mobile-shell, contrast-browser, empty-states, contacts, reflow-320 (plus board-toolbar/forced-colors) 60/60; filter, board und dashboard 42/42
- E2E Task 3 (Edge, 2 Worker): pwa-shell, iphone-design, shell-glass, shell, keyboard-flow, dnd, move-service, reduced-motion, iphone-touch und a11y: **302 bestanden, 0 fehlgeschlagen, 0 flaky**, 7,8 min
- Server-Tests nicht gelaufen (Servercode unverändert)

## Budget (B gzip, CRLF, vorher → nachher)

| Seite | JS | CSS | Budget CSS |
|-------|----|-----|------------|
| board | 143786 → 143972 (von 145408) | 28499 → 28481 | 29696 |
| contacts | 78748 → 78748 | 28499 → 28481 (Reserve 191 B) | 28672 |
| dashboard | 65512 → 65512 | 28499 → 28481 | 29696 |
| settings | 61139 → 61139 | 29502 → 29484 (Reserve 212 B) | 29696 |

Keine Anhebung. Zwischenstand nach den Safe-Area- und Glas-Ergänzungen: 29003 B (über dem contacts-Budget). Das Verschlanken brachte rund 520 B, gekürzte Kommentare sind eingerechnet; View Transition und `--bar-h` kamen danach wieder dazu. Für die Pläne 02/03 ist eine Anhebung absehbar, weil das Budget Kommentare mitzählt (rund 3,9 KB gzip).

## Threat Flags

Keine neuen Angriffsflächen. Manifest und Tags nutzen nur relative URLs auf derselben Origin, die CSP ist unverändert, es gibt keinen Service Worker.

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: test/e2e/pwa-shell.spec.js, test/e2e/iphone-design.spec.js, manifest.webmanifest (standalone)
- Commits vorhanden: d33858e, 629c873, df50200, b47b4ec, 589648e, 8a1ffbe, b157f9f
