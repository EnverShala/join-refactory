---
phase: quick-270101-kiq
plan: 04
subsystem: abnahme, view-transitions, tests
tags: [abnahme, e2e, server-e2e, view-transitions, budget, docker]
requires: [270101-kiq-03]
provides:
  - "Grüne Abnahme des Design-Pakets 2 im statischen und im Servermodus"
  - "Cross-document View Transitions laufen zuverlässig (Opt-in vor <body>)"
affects: [board.html, contacts.html, dashboard.html, login.html, settings.html, signup.html, test/unit/html-rules.test.mjs, test/e2e-server/conflict.spec.js, .planning/MORNING-CHECKS.md]
tech-stack:
  added: []
  patterns: ["Klassisches Script hinter dem Haupt-Stylesheet, damit das @view-transition-Opt-in vor dem Einfügen von <body> geparst ist"]
key-files:
  created: []
  modified:
    - board.html
    - contacts.html
    - dashboard.html
    - login.html
    - settings.html
    - signup.html
    - test/unit/html-rules.test.mjs
    - test/e2e-server/conflict.spec.js
    - .planning/MORNING-CHECKS.md
decisions:
  - "guard.js steht hinter index.css, damit Chromium das Opt-in vor <body> kennt; sonst brach jede Seitenwechsel-Überblendung ab (E-19)"
  - "Der Konsolenhinweis beim Wechsel auf Hilfe- und Rechtsseiten ohne Opt-in bleibt bewusst offen (E-20)"
  - "Server-Spec CR-01 prüft den Kartenfortschritt am Ring-Markup statt am entfallenen <progress> (E-21)"
metrics:
  completed: 2027-01-01
  tasks: 3
  commits: 4
---

# Phase quick-270101-kiq Plan 04: Gesamtabnahme Design-Paket 2 – Zusammenfassung

Die Abnahme ist grün: test:fast, die volle statische E2E-Suite mit 2 Workern ohne Wackler, die Server-E2E-Suite und test:server:full mit Test-DB. Dabei kamen zwei Fehler ans Licht, beide behoben:

1. Die Seitenwechsel-Überblendung aus Plan 01 lief praktisch nie. Chromium brach jede Transition mit einer unbehandelten Ablehnung ab.
2. Eine Server-Spec erwartete noch den Kartenbalken, den Plan 02 durch den Fortschrittsring ersetzt hat.

## Commits

| Task | Commit | Betreff |
|------|--------|---------|
| 1 (Fix) | 2f28526 | fix(270101-kiq): Seitenwechsel-Überblendung bricht nicht mehr ab |
| 2 (Fix) | 9e6521c | fix(270101-kiq): Server-E2E prüft den Kartenfortschritt am neuen Markup |
| 3 | 9087a2e | docs(270101-kiq): Abnahme und MORNING-CHECKS |
| – | (dieser) | docs(270101-kiq): Zusammenfassung Plan 04 |

## Abnahmezahlen

| Lauf | Ergebnis |
|------|----------|
| `npm run test:fast` | grün: Lint ok, Kontrast 1430 Prüfungen (alle AA), check-deps ok, Unit 808/808 (0 übersprungen, inkl. 15 Budget-Tests und neuer html-rules-Regel), Server-Tests 178/178 (28 DB-Tests bzw. -Suiten ohne Test-DB übersprungen) |
| Statische E2E, 1. Lauf (`--project=edge --workers=2`) | 740 bestanden, 1 fehlgeschlagen (network.spec „Board mit Archiv“, E-19), 18,4 min |
| Statische E2E, nach dem Fix | **741 bestanden, 0 fehlgeschlagen, 0 flaky, 0 übersprungen, 19,5 min** |
| Server-E2E, 1. Lauf (`npm run test:e2e:server`) | 367 bestanden, 1 fehlgeschlagen (conflict.spec CR-01 Iteration 2, E-21), 3 nicht gelaufen, 17,6 min |
| Server-E2E, nach der Anpassung | **371 bestanden, 0 fehlgeschlagen, 0 flaky, 0 übersprungen, 17,7 min** |
| `npm run test:server:full` (Test-DB) | 487/487, 0 übersprungen |

Gezielte Zwischenläufe: network, pwa-shell, iphone-design und auth mit 47/47, conflict.spec (Server) mit 30/30.

## Budget-Endstände (B gzip, CRLF; Budget in Klammern)

| Seite | JS | CSS |
|-------|----|-----|
| board | 144473 (145408) | 29395 (29696) |
| contacts | 78748 (78848) | 29395 (29696) |
| dashboard | 65521 (65536) | 29395 (29696) |
| index | 18665 (19456) | 29395 (29696) |
| login | 63558 (65536) | 29395 (29696) |
| signup | 65998 (66560) | 29395 (29696) |
| settings | 61139 (61440) | 30398 (30720) |
| Hilfe- und Rechtsseiten | 524 | 5209 |

In Plan 04 wurde nichts angehoben. Die Fixes ändern nur die Reihenfolge im HTML und eine Testzeile. Knapp bleiben dashboard JS (15 B), contacts JS (100 B), das CSS der App-Seiten (301 B), settings JS (301 B) und settings CSS (322 B).

## Abweichungen vom Plan

### Automatisch behobene Fehler

**1. [Regel 1 – Fehler] Cross-document View Transition brach immer ab**
- **Gefunden in:** Task 1, erster voller statischer Lauf
- **Problem:** Chromium prüft das `@view-transition`-Opt-in, wenn der Parser `<body>` einfügt. Zu diesem Zeitpunkt war die @import-Kette von index.css (28 Dateien) meist noch nicht geladen, weil kein Script den Parser aufhielt. Jede Navigation zwischen App-Seiten endete mit `InvalidStateError: … ViewTransition opt-in disabled` als unbehandelte Ablehnung, und die Überblendung lief nicht.
- **Belegt:** Per Diagnose-Spec ausgeschlossen, dass es an der Platzierung der Regel liegt: Auch eine Regel auf oberster Ebene in index.css brach ab. Mit einem klassischen Script hinter dem Stylesheet war `pagereveal.viewTransition` dagegen auf allen Seiten stabil gesetzt, auch nach dem Fix: signup, login, dashboard, board, contacts und settings jeweils `true` ohne Fehler.
- **Fix:** guard.js steht auf 6 Seiten hinter `<link rel="stylesheet" href="/styles/index.css">`. theme-init.js bleibt das erste Script vor dem Stylesheet (bestehende Regel). index.html leitet immer um und bleibt unverändert. Eine neue Regel in html-rules.test.mjs hält die Reihenfolge fest.
- **Dateien:** board.html, contacts.html, dashboard.html, login.html, settings.html, signup.html, test/unit/html-rules.test.mjs
- **Commit:** 2f28526

**2. [Regel 1 – überholter Test] Server-Spec suchte den entfallenen Kartenbalken**
- **Gefunden in:** Task 2, erster Server-E2E-Lauf
- **Problem:** conflict.spec „CR-01 (Iteration 2)“ erwartete `[data-task-id] progress` mit dem Wert 1. Seit Plan 02 (E-10) zeigt die Karte stattdessen den Ring und den Text „n/m Unteraufgaben“.
- **Fix:** Gleiche Aussage über `.card-progress-text` mit dem Text „1/1 Unteraufgaben“. Keine Erwartung gelockert, Configs, `retries` und `failOnFlakyTests` unverändert.
- **Dateien:** test/e2e-server/conflict.spec.js
- **Commit:** 9e6521c

### Offen gelassen (dokumentiert)

- **E-20:** Beim Wechsel von einer App-Seite auf eine Hilfe- oder Rechtsseite meldet Chromium weiter „opt-in disabled“ in der Konsole, weil diese Seiten bewusst kein Opt-in haben. Für Nutzer ist nichts sichtbar, und kein Test schlägt an. Ein Fix bräuchte entweder eine Überblendung plus ein blockierendes Script auf den Rechtsseiten oder JS im `pageswap` der App-Seiten, und die dashboard-Reserve liegt bei nur 15 B.

## Umgebung und Docker

- **Worktree-Basis:** Der Worktree startete auf f8f68fe und wurde gemäß Vorgabe auf d7e62ce zurückgesetzt.
- **Port 4173:** frei, kein alter Dev-Server musste beendet werden.
- **node_modules:** `node_modules` und `server/node_modules` als temporäre Junctions aufs Hauptrepo, nach dem Lauf entfernt und nicht committet.
- **Docker vorher:** `join-db-1` lief (54c5eb34688e, gestartet 2026-12-26T09:11:03Z), `join-db-test-1` war gestoppt.
- **Docker nachher:** unverändert. Der Container db-test wurde nur per `docker compose --profile test stop db-test` gestoppt, ohne `down`. Dieselbe ID und Startzeit von join-db-1 sind per `docker inspect` geprüft.
- Nichts gepusht. STATE.md und ROADMAP.md sind laut Vorgabe nicht geändert.

## Neue MORNING-CHECKS-Einträge

E-19 (Opt-in-Fix), E-20 (Rechtsseiten offen) und E-21 (Server-Spec angepasst). Dazu Info-Zeilen zu Testzahlen, Budgets, Docker und „Akzentfarbe ausgelassen, kein Service Worker“ sowie eine gebündelte 12-Punkte-Handprüfung für das echte iPhone.

## Known Stubs

Keine.

## Self-Check: PASSED

- Die geänderten Dateien sind vorhanden und committet: board.html, contacts.html, dashboard.html, login.html, settings.html, signup.html, test/unit/html-rules.test.mjs, test/e2e-server/conflict.spec.js und .planning/MORNING-CHECKS.md.
- Die Commits 2f28526, 9e6521c und 9087a2e sind im Branch worktree-agent-a83c8160415ae379a vorhanden.
