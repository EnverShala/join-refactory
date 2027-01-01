---
phase: quick-270101-qwk
plan: 01
subsystem: ui-dashboard
tags: [design, aurora, a11y, kontrast, css]
requires: []
provides: [aurora-hintergrund-uebersicht]
affects: [styles/10-tokens.css, tools/contrast-pairs.mjs, dashboard.html, styles/components/stats.css]
tech-stack:
  added: []
  patterns: [Deko-Element aria-hidden statt Pseudo-Element, einmalige CSS-Animation nur mit from-Keyframe]
key-files:
  created: [test/e2e/aurora.spec.js]
  modified: [styles/10-tokens.css, tools/contrast-pairs.mjs, dashboard.html, styles/components/stats.css, .planning/MORNING-CHECKS.md]
decisions:
  - "Kontrast-Gate: je Aurora-Fleck über Glow und über seinem html-Blob statt Vollüberlagerung (die fällt schon ohne Aurora durch)"
  - "Blanker Aurora-Grund bekommt eigene Paare (text/muted/accent, focus, Export-Erinnerung), nur glass-aurora-* in SURFACES"
  - "Alphas: --aurora-a hell 0.12 / dunkel 0.12, --aurora-b hell 0.10 / dunkel 0.14"
  - "Keine Budget-Anhebung: CSS 29679/29696 B gzip (Reserve 17 B)"
metrics:
  duration: 23min
  completed: 2027-01-01
---

# Quick 270101-qwk: Aurora-Hintergrund auf der Übersicht – Zusammenfassung

Die Übersicht hat jetzt einen Aurora-Hintergrund aus reinem CSS: ein einzelnes `aria-hidden`-Element mit drei weichen radialen Flecken in den Markenfarben (Tokens mit `light-dark()`). Es driftet einmal 4 s und steht danach still. Bei reduzierter Bewegung bleibt es statisch, bei forced-colors und `prefers-contrast: more` ist es aus. Der Kontrast ist per Gate belegt (1678 Prüfungen, alle AA), das Budget wurde ohne Anhebung eingehalten.

## Commits

| Task | Commit | Inhalt |
|------|--------|--------|
| 1 | e6e5ab3 | feat: Aurora-Tokens (`--aurora-a/-b`, `--dur-aurora`) und Kontrast-Stapel |
| 2 (RED) | ebc5c3b | test: E2E-Spec aurora.spec.js (5 von 10 rot) |
| 2 (GREEN) | 4b22564 | feat: Deko-Element in dashboard.html und `.aurora`-CSS in stats.css |
| 3 | 935f5d7 | docs: MORNING-CHECKS E-23 bis E-26, iPhone-Punkt (13) |

## Abnahme

- `npm run test:fast`: grün (Exit 0), Lint, Kontrast **1678 Prüfungen, alle AA** (vorher 1430), Deps, Unit **808/808**. Die Server-Tests wurden im Worktree übersprungen, weil `server/node_modules` fehlt.
- Gezielte E2E-Specs (Projekt edge): aurora, dashboard, a11y, reduced-motion, forced-colors, reflow-320, cls, shell-glass, contrast-browser, contrast-probe, iphone-design, layout: **320 bestanden, 0 fehlgeschlagen, 0 flaky, 11,0 min**.
- aurora.spec.js einzeln: 10/10 grün (22,7 s). Vorher rot (5 fehlgeschlagen, Element fehlte).
- Die volle E2E-Suite ist nicht gelaufen (Auftrag).

## Budget (B gzip, CRLF)

| Messung | vorher | nachher | Budget | Reserve |
|---------|--------|---------|--------|---------|
| CSS App-Seiten | 29469 | 29679 | 29696 | 17 |
| CSS settings | 30472 | 30682 | 30720 | 38 |
| JS dashboard | 65521 | 65521 | 65536 | 15 (unverändert) |

Keine Verschlankung und keine Anhebung, `test/unit/budget.test.mjs` unverändert. Die nächste CSS-Erweiterung braucht Platz (Hinweis in E-25).

## Abweichungen vom Plan

**1. [Rule 1 – Bug im Prüfmodell] Kontrast-Stapel auf realistische Geometrie umgestellt**
- **Gefunden in:** Task 1
- **Problem:** Der geplante Worst-Case-Stapel `['bg-glow','blob-a','blob-b','aurora-a','aurora-b']` fällt schon ohne Aurora durch (muted dunkel 4,50 < 4,55). Auch bei Alpha 0,06 blieben 21 Verstöße, die allein von Glow plus Blob kamen.
- **Lösung:** Nach dem Plan-Fallback („realistische Geometrie“) und dem bestehenden Modell (bg-blob-* getrennt vom Glow) wird jeder Fleck über dem Glow und über seinem html-Blob geprüft. Die Flecken selbst überlappen sich nicht. Die Glas-Varianten stehen in SURFACES, damit alle Chip-, Hover- und Fortschrittspaare greifen. Für den blanken Aurora-Grund gibt es eigene Paare für text/muted/accent (4,5 + 0,05), focus (3) und die Export-Erinnerung. Die Tönungs-Chips haben schon heute auf dem blanken Grund (hell) keine Reserve, stehen auf der Übersicht aber nur auf Glas. Grenzwerte und Margen sind unverändert.
- **Dateien:** tools/contrast-pairs.mjs. **Commit:** e6e5ab3. Dokumentiert in E-23, dort auch der Altbefund „Glow plus Blob wird nirgends zusammen geprüft“.

**2. Alphas unter den Einstiegswerten:** Statt 0.20/0.22 und 0.16/0.18 gelten jetzt hell 0.12/0.10 und dunkel 0.12/0.14 (die größten AA-fähigen Werte in 0,02-Schritten). Das liegt über der Sichtbarkeitsgrenze von etwa 0.10.

**3. `prefers-contrast: more`** steht als verschachtelte Regel in `.aurora` statt als eigener Top-Level-Block, gleiche Wirkung bei weniger Bytes.

## Schwächste Kontrastwerte (Aurora-Paare)

- Hell: 3,06 (border-control, Export-Erinnerung über aurora-blob-a, min 3), 4,59 (muted, min 4,5)
- Dunkel: 3,02 (border-control über aurora, min 3), 4,57 (muted, min 4,5)

## MORNING-CHECKS

E-23 (Gestaltung und Kontrast), E-24 (Bewegung und Abschaltung), E-25 (Budget), E-26 (Abnahme), dazu Punkt (13) in der iPhone-Handprüfung.

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: test/e2e/aurora.spec.js, styles/components/stats.css (`@keyframes aurora`), dashboard.html (`class="aurora"`), styles/10-tokens.css (`--aurora-a`)
- Commits vorhanden: e6e5ab3, ebc5c3b, 4b22564, 935f5d7
- CRLF: alle geänderten Dateien melden „with CRLF line terminators“
