---
phase: quick-261228-1to
plan: 01
subsystem: test
tags: [e2e, playwright, flaky, W-06]
requirements-completed: [W-06]
key-files:
  modified:
    - test/e2e/helpers.js
    - test/e2e/layout.spec.js
    - test/e2e/network.spec.js
    - test/e2e/a11y.spec.js
    - test/e2e/auth.spec.js
    - test/e2e/attachments.spec.js
    - .planning/phases/10-authentifizierung-und-querschnitt-schutz/deferred-items.md
key-decisions:
  - "Die 404 der Modus-Probe wird nur im Test ausgenommen (eigener Origin, Pfad /api/auth/config, Status 404)."
  - "Kein App-Code geändert: der vermutete Fokus-Race ist laut Code nicht möglich und ließ sich nicht reproduzieren."
completed: 2026-12-28
---

# Quick-Task 261228-1to: E2E-Suite grün nach Phase 10

Die statische E2E-Suite ist grün (565 bestanden, 0 flaky, 0 fehlgeschlagen). Geändert wurden nur Tests, kein App-Code.

## Commits

- `1259738` Auth-Karte eindeutig wählen, erwartete Probe-404 ausnehmen
- `11024e0` vor der ersten Interaktion auf das Ende des Seiten-Boots warten
- `8246aac` erledigte Punkte in deferred-items.md markiert
- `c7a206d` Abmelden und Task-Dialog erst nach dem Boot bedienen (Nachtrag zu Task 2)

## Ergebnisse

| Prüfung | Ergebnis |
|---|---|
| Voller statischer Lauf, 3 Worker, Endstand | 565 bestanden, 0 flaky, 0 fehlgeschlagen |
| Server-E2E | 15/15 (vor dem letzten reinen Test-Commit) |
| Unit | 544/544 |
| Server-Tests | 272/272, 0 übersprungen |
| lint, contrast, deps | grün |
| playwright.config.js | unverändert |
| Neue `waitForTimeout` | keine |

## Deterministische Fehler

1. **layout:176:** `.auth-card` traf auf `/signup` auch die versteckte `#closed-card`. Jetzt `.auth-card:not([hidden])` mit `toHaveCount(1)`.
2. **network:71 und :90:** Die 404 von `/api/auth/config` ist im statischen Betrieb gewollt. `collectNetwork` nimmt genau diese Meldung aus. Ein Gegenprobe-Test zeigt, dass andere 404 weiter gemeldet werden. `:71` prüft zusätzlich, dass die Probe wirklich 404 liefert.
3. **keyboard-flow / Fokus-Race:** nicht reproduziert und nicht geändert, siehe unten.

## Flaky Tests

"Vor dem Boot" heißt: Der Test bediente die Seite, bevor `bootPage` die Listener gesetzt hatte. Der Mechanismus ist belegt: Mit künstlich um 1,5 s verzögertem `login.js` bleibt ein früher Klick auf den Gast-Button auf `/login`, mit Warten auf `data-ready` landet er auf `/dashboard`.

| Test (alte Zeile) | Reproduziert | Ursache | Fix |
|---|---|---|---|
| auth:171 (WR-05) | ja, 1 von 5 (`ERR_ABORTED`) | Marker wurde gesetzt, während `/login` noch bootete; die Umleitung nach `/dashboard` brach das `goto` ab (aus dem Code abgeleitet) | erst auf `data-ready` warten; zweiter Tab auf `/imprint.de` statt `/login` |
| auth:103 (`?next`) | nein | wahrscheinlich: `logOut()` klickte vor dem Boot | `waitReady` in `logOut` |
| a11y:204, :253, :262, :320, :336 | nein (120/120, später 675/675) | wahrscheinlich: Gast-Klick oder Bedienung vor dem Boot | `gotoReady`/`waitReady` in `prepare()` und den Board-Setups |
| attachments:84 | nein | wahrscheinlich: Klick auf "Aufgabe anlegen" vor Verdrahtung des Task-Dialogs (`aria-busy` endet früher) | `waitReady` nach Gast-Login-Seite und Board |
| dashboard:85, dnd:125 | nein | wahrscheinlich: dasselbe in `guestBoard` | `guestBoard` wartet auf `data-ready` |
| data:60 (Export) | nein | unbekannt; der Test wartete schon auf `data-ready` | nicht geändert |

## Abweichungen vom Plan

**Fokus-Race (Task 1c) nicht umgesetzt.** Die Planannahme passt nicht zum Code:

- Geschützte Seiten sind per `html[data-guard] body { visibility: hidden }` unsichtbar, bis `bootPage` das Attribut entfernt.
- `initNavFocus()` läuft direkt danach im selben synchronen Block. Die Nav-Links sind also nie bedienbar, bevor der Klick-Listener existiert.
- `keyboard-flow` bestand in allen Läufen (10 Wiederholungen je Viewport plus jeder volle Lauf).

Deshalb sind `shell.js` und `boot-page.js` unverändert. Falls der Fehler bei dir reproduzierbar auftrat, brauche ich die Fehlermeldung.

**Probe-Timeout (Hypothese 2) nicht geändert.** In keinem Lauf trat ein Boot-Fehler durch den 1500-ms-Timeout auf. Die Hypothese ist damit weder bestätigt noch widerlegt; `server-mode.js` ist unverändert.

**Zusätzlich geändert:** `helpers.js` hat jetzt `waitReady` und `gotoReady`. `data.spec.js`, `dashboard.spec.js` und `dnd.spec.js` blieben selbst unverändert.

## Grenzen des Nachweises

- Schon der Basislauf nach den Fixes 1 und 2, vor jeder Stabilisierung, war 565/565 ohne flaky. Die grünen Endläufe beweisen daher nicht, dass die seltenen Flakes beseitigt sind.
- Die früheren Flakes traten teils unter höherer Last auf (mehr Worker). Ich habe wegen des Arbeitsspeichers nur mit 3 Workern gemessen.
- Ein Nutzer, der in den ersten Millisekunden auf "Als Gast fortfahren" klickt, verliert den Klick ebenfalls. Das ist ein kleines App-Verhalten, das hier nicht geändert wurde.

## Self-Check: PASSED

Commits `1259738`, `11024e0`, `8246aac` und `c7a206d` liegen auf `worktree-agent-a78351ee89d760fe9`; der Arbeitsbaum war vor dem Schreiben dieser Datei sauber.
