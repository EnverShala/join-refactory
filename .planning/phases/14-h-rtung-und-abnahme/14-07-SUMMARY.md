---
phase: 14-h-rtung-und-abnahme
plan: 07
subsystem: infra
tags: [hosting, nginx, caddy, csp, backup, postgres, dsgvo, drift-test]

requires:
  - phase: 13
    provides: Servermodus (Node, PostgreSQL), statischer Release mit htaccess.template
provides:
  - "docs/hosting-headers.md mit den zwei Betriebsarten Statischer Release und Servermodus"
  - "Drift-Test Doku gegen scripts/htaccess.template in test/unit/csp.test.mjs"
affects: [14-06, 14-08, 14-22]

tech-stack:
  added: []
  patterns: ["Maschinenlesbare Markdown-Tabelle in der Doku, per node:test gegen die Konfigurationsvorlage geprüft"]

key-files:
  created: []
  modified:
    - docs/hosting-headers.md
    - docs/deploy-allinkl.md
    - test/unit/csp.test.mjs

key-decisions:
  - "Die Vorlagen für den Servermodus liefern /srv/join/release statt /srv/join/dist aus; Checkout liegt in /srv/join"
  - "X-Frame-Options DENY steht auch in den nginx- und Caddy-Vorlagen (Gleichstand mit dem statischen Release)"
  - "Sicherungsrotation als Beispiel 14 Tage, Verschlüsselung mit age"

requirements-completed: [ACC-07]

duration: 10min
completed: 2026-12-30
---

# Phase 14 Plan 07: Hosting-Doku Summary

**Die Hosting-Doku ist in statischen Release (All-Inkl) und Servermodus (nginx, Node, PostgreSQL) gegliedert, und ein Test hält die Header-Tabelle in beide Richtungen deckungsgleich mit `scripts/htaccess.template`.**

## Performance

- **Dauer:** ca. 10 min
- **Abgeschlossen:** 2026-12-30
- **Tasks:** 2 von 2
- **Geänderte Dateien:** 3

## Accomplishments

- Statischer Release: Header- und Cache-Tabelle wie ausgeliefert, Sprachaushandlung, Verweis auf `deploy-allinkl.md`, keine Subdomain mehr.
- Servermodus: nginx mit `/api`-Proxy, Body-Grenzen und Timeouts, Caddy kurz, Cookie und Proxy-Vertrauen, Logs ohne IP, systemd, Deploy-Reihenfolge, PostgreSQL-Logparameter, Umgebungsvariablen, Aufräumfristen, Backup mit Wiederherstellungstest.
- Drei neue Tests: Tabellenabgleich, Pflichtbegriffe und `log_format` ohne `$remote_addr`, keine echte Domain und keine fremde IPv4-Adresse.

## Task Commits

1. **Task 1: hosting-headers.md in zwei Betriebsarten gliedern** - `c335136` (docs)
2. **Task 2: Drift-Test Doku gegen htaccess.template** - `b1ffd96` (test)

## Prüfungen

- `node --test test/unit/csp.test.mjs test/unit/release.test.mjs`: 34 Tests, `fail 0`.
- `npx eslint test/unit/csp.test.mjs`: ohne Befund.
- Gegenprobe 1: Zeile `X-Frame-Options` aus der Tabelle entfernt, Test rot (`fehlt in der Doku: alle | X-Frame-Options | DENY`), danach zurückgesetzt.
- Gegenprobe 2: erfundene Zeile `X-Erfunden` ergänzt, Test rot (`steht nicht in htaccess.template`), danach zurückgesetzt.
- Die Greps aus den Akzeptanzkriterien treffen alle zu (`enver-shala`: 0, je eine Überschrift pro Betriebsart).
- Kein Playwright- und kein Server-Testlauf, daher keine Sperre belegt und keine Prozesse gestartet.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Startseite `/` in der nginx-Vorlage**
- **Gefunden bei:** Task 1
- **Problem:** `try_files $uri $uri.html =404` in `location /` findet für `/` nach meiner Einschätzung keine Datei und liefert 404.
- **Fix:** eigener Block `location = /` mit `try_files /index.html =404`.
- **Commit:** `c335136`

**2. [Rule 1 - Bug] Positionale Captures bei der Sprachaushandlung**
- **Gefunden bei:** Task 1
- **Problem:** `try_files /$1.$join_lang.html` kann `$1` verlieren, weil der `map`-Block selbst eine Regex auswertet.
- **Fix:** Named Captures (`page`, `lang`); die direkten Fassungen `.de`/`.en` setzen zusätzlich `Content-Language` und `Vary`.
- **Commit:** `c335136`

**3. [Rule 2 - Fehlende Absicherung] Ergänzungen in den Vorlagen**
- `/server/` ist in nginx und Caddy gesperrt, der HTTP-Redirect-Block schreibt kein Access-Log mit IP.
- `location ^~ /api/`, damit die Regex-Sperren API-Pfade nicht abfangen.
- **Commit:** `c335136`

**Gesamt:** 3 Abweichungen, alle innerhalb der Doku, keine Erweiterung des Umfangs.

Der Commit-Trailer nennt `Claude Sonnet 5.6` statt des im Auftrag genannten `Claude Opus 5.5`, weil die Attributionsvorgabe der Umgebung das tatsächlich ausführende Modell vorgibt.

## Issues Encountered

- Git-Bash-`sed` hat die Zeilenenden in `docs/deploy-allinkl.md` beim ersten Versuch nicht wie erwartet behandelt. Die Datei wurde zurückgesetzt und mit Node geändert. Alle drei Dateien haben durchgehend CRLF.

## Known Stubs

Keine. `[DOMAIN]` ist der beabsichtigte Platzhalter.

## User Setup Required

Keine für diesen Plan.

## Next Phase Readiness

- `CHANGE_LOG_RETENTION_DAYS` ist dokumentiert, wird aber erst mit Plan 14-08 in `server/config.mjs` und `.env.example` eingeführt. Die Tabelle der Aufräumfristen beschreibt den Stand nach 14-08.
- Der Satz „Die Datenschutzerklärung nennt diese Fristen“ setzt Plan 14-06 voraus.

## Für MORNING-CHECKS

- **Vor dem ersten VPS-Einsatz prüfen:** Die nginx- und Caddy-Vorlagen sind nicht syntaktisch geprüft, weil lokal weder nginx noch Caddy vorhanden ist (`nginx -t` bzw. `caddy validate` auf dem Zielsystem). Ebenso die mit „[vor Einsatz prüfen]“ markierten Annahmen: nginx `error_log`, PostgreSQL-Logparameter, `proxy_request_buffering off`, `http2 on`, `mime.types`.
- **Entscheidung (autonom):** Rotation der Sicherungen als Beispiel 14 Tage und Verschlüsselung mit `age`. Die Frist ist eine Betreiberentscheidung.
- **Juristisch:** Prüfen, ob die Aussage zu Sicherungen in der Datenschutzerklärung zur gewählten Rotationsfrist passt.

## Self-Check: PASSED

- Vorhanden: `docs/hosting-headers.md`, `docs/deploy-allinkl.md`, `test/unit/csp.test.mjs`
- Commits vorhanden: `c335136`, `b1ffd96`
