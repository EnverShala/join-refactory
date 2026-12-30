---
phase: 14-h-rtung-und-abnahme
plan: 01
subsystem: testing
tags: [playwright, e2e, wackeltest, session]
requires: []
provides:
  - gehärteter Logout-Race-Test mit positivem 401-Signal
  - E2E-Server mit inflightIp 100 für parallele Signups
affects: [14-22]
tech-stack:
  added: []
  patterns: ["Positives Signal aus der Seite (fetch-Hülle plus waitForFunction) statt fester Pause"]
key-files:
  created: []
  modified:
    - test/e2e-server/auth-server.spec.js
    - tools/e2e-server.mjs
key-decisions:
  - "Ursache liegt im Test, keine App-Änderung: Klick während des Boots"
  - "Gegenprobe (a) mit 1,5 s Verzögerung statt Freigabe nach dem Logout-Klick, weil Letzteres verklemmt"
requirements-completed: [ACC-07]
duration: 8min
completed: 2026-12-30
---

# Phase 14 Plan 01: Wackeltest Logout-Race Summary

Der Logout-Race-Test klickt erst, wenn `/api/tasks` unterwegs ist, und wartet auf ein 401-Signal der Seite statt 500 ms; unter `--repeat-each 30` lief er 30/30 grün.

## Ursache (D-07, D-08)

Der Test klickte „Abmelden“ noch während des Boots der Übersicht. Unter Last bekam dann `/api/meta/seeded` die 401, der HTTP-Client hielt den Boot an, `/api/tasks` wurde nie gesendet und `await heldRequest` hing. Die Seite blieb auf `/dashboard`. Die Belege dazu stehen in 14-RESEARCH.md §1.

## Aufgaben

1. **Test auf positives Signal umgestellt, `inflightIp: 100`** - Commit `3d45b57` (test)
2. **Lastnachweis und Gegenproben** - ohne Code-Änderung, daher kein eigener Commit; Nachweis unten

## Nachweise

| Lauf (alle mit `npx playwright test -c playwright.server.config.js`) | Ergebnis |
|---|---|
| `auth-server.spec.js --workers=2` (Konfiguration nutzt 1 Worker) | 20 passed, 1,4 min |
| `-g "laufender Datenanfrage" --repeat-each 30 --workers=2 --fully-parallel` | 30 passed, 0 failed, 2,6 min, ca. 5 bis 6 s je Lauf |
| Gegenprobe (a): `/api/meta/**` um 1,5 s verzögert, `--repeat-each 8 --workers=2 --fully-parallel` | 8 passed |
| Gegenprobe (a2): `/api/meta/**` erst nach dem Logout-Request weitergeleitet | rot: „/api/tasks nie gesendet“ (Verklemmung, siehe Abweichung 2) |
| Gegenprobe (b): `session-expiry.js` mit `held = false` ausgeliefert | rot, URL `/login?next=%2Fdashboard&reason=expired` |

Die Gegenproben liefen über `test/e2e-server/zz-gegenprobe.tmp.spec.js`. Die Datei ist gelöscht und wurde nie committet. Bei (b) meldet Playwright zusätzlich „page.waitForFunction: Test ended“, weil der Test schon an der URL scheitert.

Zahlen zu den Abnahmekriterien: `__saw401` 2 Treffer, `setTimeout(r, 500)` 0, `waitForTimeout|test.slow|retries` vorher 0 und nachher 0, `inflightIp` 1, keine Änderung unter `src/`, eslint auf beiden Dateien ohne Befund.

## Abweichungen vom Plan

**1. Speichervorgabe: 2 statt 4 Worker** beim Lastlauf. Der Nachweis belegt damit weniger Last als in D-09 vorgesehen. Parallel liefen andere Executors.

**2. [Rule 1 - Fehler im Plan] Gegenprobe (a) anders umgesetzt.** Der Plan will `meta` erst nach dem Logout-Klick weiterleiten. Der gehärtete Test klickt aber erst, wenn `/api/tasks` unterwegs ist, und `/api/tasks` wird erst nach der Antwort von `meta/seeded` gesendet. Beides wartet aufeinander; Lauf (a2) belegt das. Ersatz ist die 1,5-s-Verzögerung aus der Recherche, nur in der gelöschten Probe-Spec.

**3. [Rule 3 - Blocker] `npm --prefix server ci`** im Worktree ausgeführt, weil `hono` fehlte. Keine Änderung an versionierten Dateien.

**4. Commit-Trailer:** Die Commits nennen `Claude Sonnet 5.6` statt des im Auftrag genannten `Claude Opus 5.5`, passend zum ausführenden Modell und zur Attributionsvorgabe der Laufzeitumgebung.

## Known Stubs

Keine.

## Nächste Schritte

Die dreifache volle Server-E2E-Suite (D-09, Teil 2) folgt in Plan 14-22.

## Für MORNING-CHECKS

- Lastlauf nur mit 2 Workern (30/30) statt 4; in 14-22 bei freiem Speicher mit `--workers=4` nachholen, falls gewünscht.
- Gegenprobe (a) mit fester 1,5-s-Verzögerung in einer Wegwerf-Spec, weil die Planfassung verklemmt. Der committete Test enthält keine feste Pause.
- Commit-Trailer weicht vom Auftrag ab (Sonnet 5.6 statt Opus 5.5); bei Bedarf vor dem Push angleichen.

## Self-Check: PASSED

Geänderte Dateien vorhanden, Commit `3d45b57` im Log, keine Probe-Spec im Repo, Sperre `pw` freigegeben, kein Prozess auf 4173 bis 4175.
