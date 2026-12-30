---
phase: quick-261230-vz8
plan: 01
subsystem: ci-deploy
tags: [github-actions, ftps, lftp, playwright, smoke-test]
requirements-completed: [QUICK-261230-vz8]
key-files:
  created:
    - .github/workflows/ci-deploy.yml
    - scripts/deploy-ftp.sh
    - tools/smoke-live.mjs
    - test/unit/smoke-live.test.mjs
  modified:
    - playwright.config.js
    - playwright.server.config.js
    - docs/deploy-allinkl.md
    - .planning/MORNING-CHECKS.md
    - test/e2e/archive.spec.js
    - test/e2e/keyboard.spec.js
    - test/e2e/labels.spec.js
completed: 2026-12-31
---

# Quick-Task 261230-vz8: CI und Deploy nach All-Inkl

GitHub-Actions-Pipeline mit Tests, FTPS-Upload nach join.enver-shala.de (Wiederholung nach 426, Verifikation, kein Löschen) und Smoke-Test der Live-Seite. Nichts gepusht.

## Commits

| Hash | Inhalt |
|---|---|
| b59b550 | test: fehlschlagender Test für den Smoke-Check (RED) |
| 62b2d8e | feat: `tools/smoke-live.mjs` und `PW_CHANNEL` (GREEN) |
| cc8f8e9 | feat: `ci-deploy.yml` und `deploy-ftp.sh` |
| 2bb6ea4 | test: Archiv- und Toast-Test stabilisiert |
| b9d87fa | test: Labels-Umbenennen-Test stabilisiert |
| b7c3149 | docs: Doku §9 und MORNING-CHECKS |

## Entscheidungen

- **E-01:** `PW_CHANNEL` wählt den Browserkanal, Default `msedge`; die CI nutzt `chromium`.
- **E-02:** `perf` ist ein eigener, nicht deploy-blockierender Job; Grenze 200 ms unverändert.
- **E-03:** Job `fast` mit echter Postgres, `REQUIRE_SERVER=1` und `REQUIRE_DB=1`.
- **E-04:** Upload mit `lftp` über `scripts/deploy-ftp.sh`, keine Marketplace-Action.
- **E-05:** Kein Löschen; `--delete` nur bei Repo-Variable `FTP_ALLOW_DELETE=true`.
- **E-06:** Deploy nur bei Push auf `main`; `workflow_dispatch` nur Tests.
- **E-07:** Actions per SHA gepinnt (checkout v7.0.1, setup-node v7.2.0, upload-artifact v7.0.2), per `gh api` ermittelt und per `git ls-remote` bestätigt.
- **E-08:** Der Deploy-Job baut das Release selbst.

## Abweichungen vom Plan

**1. [Regel 1] Verifikation des Plans hätte nichts erkannt.** lftp 4.9.2 schreibt Uploads im Dry-Run als `get -O <Ziel> file:<Quelle>`, nicht als `put`. Die Prüfung filtert jetzt `get|put|mkdir`. Commit cc8f8e9.

**2. [Regel 1] Nachlauf-Strategie geändert.** lftp behandelt 426 als "Fatal error" und wiederholt nicht selbst. Statt 1 Durchgang plus 2 Nachläufen mit `--ignore-time`: lokale Dateien frisch stempeln, den normalen Abgleich bis zu 8-mal wiederholen, bis ein Durchgang fehlerfrei endet, danach Dry-Run mit `--ignore-time`. Ohne fehlerfreien Durchgang schlägt der Job fehl. Commit cc8f8e9.

**3. [Regel 2] Ergänzungen im Skript:** `--overwrite` (ohne Löschrecht), `ftp:list-options -a` (`.htaccess` sichtbar), Zeichenprüfung für Host und Benutzer, optionale Variablen `FTP_PASSES` und `FTP_PASS_PAUSE`.

**4. [Regel 3] Drei E2E-Tests unter Linux-Chromium instabil** und damit deploy-blockierend. Nur Tests geändert, Erwartungen nicht gelockert:
- `archive.spec.js`: wartet, bis die verzögerte Löschung gespeichert ist (Commit 2bb6ea4).
- `keyboard.spec.js`: Testuhr angehalten (Commit 2bb6ea4).
- `labels.spec.js`: wartet auf die Ansage mit dem neuen Namen und auf den geöffneten Dialog (Commit b9d87fa).

Zusätzlich zum RED/GREEN-Schritt entstand in Task 1 ein eigener Test-Commit.

## Prüfergebnisse

| Prüfung | Ergebnis |
|---|---|
| actionlint (Docker, Worktree-Mount) | ohne Befund |
| `bash -n`, shellcheck | sauber (SC2153 als Fehlalarm per Kommentar abgeschaltet) |
| `test:fast` lokal (Windows) | grün, Unit 796/796; Server-Tests übersprungen (kein `server/node_modules` im Worktree) |
| `test:fast` Linux-Container mit Postgres | Unit 796/796, Server 487/487, 0 Skips |
| Server-E2E, Linux Chromium | 369/369 |
| Perf, Linux Chromium | 1/1 (move P30 96 ms, dialog 56 ms, filter 168 ms) |
| Statische E2E, Linux Chromium | 1. Lauf 594 + 1 rot + 1 wackelig; 2. Lauf 595 + 1 rot; 3. Lauf 596/596 (vor dem letzten Labels-Fix, danach 40/40 Wiederholungen dieses Tests) |
| Live-Smoke gegen join.enver-shala.de | 9/9 OK |

Das Deploy-Skript wurde gegen einen lokalen FTPS-Server (pyftpdlib im Container, Konto ohne Löschrecht) geprüft: fremdes Zertifikat bricht ab, 25 % 426-Fehler führen trotzdem zu identischem Stand (mit und ohne MFMT, auch bei gleich großen Änderungen), eine dauerhaft fehlschlagende Datei ergibt Exit 1 mit Pfadangabe, das Passwort erschien in keiner Ausgabe.

## Offen

- Environment `production` mit `FTP_HOST`, `FTP_USER`, `FTP_PASSWORD` anlegen (`docs/deploy-allinkl.md` §9), dann selbst pushen.
- Gegen den echten All-Inkl-Server lief der Upload noch nicht.
- Weitere seltene E2E-Wackler sind nicht ausgeschlossen.
- README-Badge übersprungen: keine `README.md` im Wurzelverzeichnis.
- Keine neuen npm-Abhängigkeiten.

## Self-Check: PASSED

Die neuen Dateien sind committet, alle sechs Commits liegen auf `worktree-agent-ab2a7f0c2b300d94c`, `git status` war vor dem Anlegen dieser SUMMARY sauber.
