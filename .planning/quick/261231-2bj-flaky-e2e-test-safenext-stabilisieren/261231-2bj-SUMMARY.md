---
phase: quick-261231-2bj
plan: 01
subsystem: e2e-tests
tags: [playwright, flaky, safeNext]
key-files:
  modified:
    - test/e2e/auth.spec.js
decisions:
  - "Ursache liegt im Test, kein App-Code geändert"
metrics:
  tasks: 2
  files: 1
  completed: 2026-12-31
---

# Quick Task 261231-2bj: Flaky E2E-Test safeNext Summary

Die Schleife mit Storage-Löschen wurde durch je einen isolierten Test pro `next`-Wert ersetzt. Das Zeitrennen mit der Guard-Weiterleitung kann damit nicht mehr auftreten.

## Änderung

- Zwei Tests (`%2Fcontacts -> /contacts`, `%2F%2Fevil.com -> /dashboard`), URL-Erwartungen unverändert, zusätzlich `waitReady` auf der Zielseite.
- Kein `sessionStorage.clear(); localStorage.clear()` mehr im safeNext-Test.
- `playwright.config.js`, Helpers und App-Code unverändert.
- Commit: `12e0130`

## Ursache (empirisch)

**Alter Test, unverändert:** `--repeat-each=30 --retries=0`, Edge, 2 Worker: 30 passed. Der Flake hat sich lokal **nicht** von selbst reproduziert.

**Nachbau mit Navigationslog** (Skript im Scratchpad, nicht eingecheckt, Edge):

| Lauf | Beobachtung | Endziel |
|------|-------------|---------|
| ohne Verzögerung | URL-Erwartung erfüllt bei `data-ready=false`, `goto` gewinnt | `/dashboard` |
| `boot-page.js` 300 ms und `goto` auf evil.com 1500 ms verzögert | nach dem Storage-Löschen navigiert der Browser nach `/login?next=%2Fcontacts` | `/contacts` |

Damit ist belegt: `toHaveURL(/contacts)` ist vor Ende von `bootPage` erfüllt, das Löschen löst die Guard-Weiterleitung in `boot-page.js` aus, und diese kann das folgende `goto` verdrängen.

Einschränkung: Im Nachbau meldete `page.goto` zusätzlich `net::ERR_ABORTED`. Der CI-Fehler laut Plan zeigte nur die falsche URL. Das exakte CI-Timing wurde also nicht 1:1 nachgestellt.

## Abnahme

| Prüfung | Ergebnis |
|---------|----------|
| `-g "safeNext" --repeat-each=30 --retries=0`, Edge | 60 passed, 0 failed, 0 flaky (3,6 min) |
| dasselbe mit `PW_CHANNEL=chromium` | 60 passed, 0 failed, 0 flaky (3,1 min) |
| ESLint auf `auth.spec.js` | sauber |
| `npm run test:fast` | Exit 0, Unit 796 passed / 0 failed |

`test:server` hat in diesem Worktree **alle Server-Tests übersprungen** (`server/node_modules` fehlt).

## Abweichungen vom Plan

- **[Regel 3] Port 4173 belegt:** Im Haupt-Checkout lief parallel ein fremder E2E-Gesamtlauf, und die Config hat `reuseExistingServer: false` mit festem Port. Die Abnahme lief deshalb über eine Wrapper-Config im Scratchpad (`pw-port4373.config.mjs`), die die Repo-Config importiert und nur Port (4373), `testDir`, `cwd` und `outputDir` setzt. Retries, Timeouts und `failOnFlakyTests` blieben erhalten, `--retries=0` nur auf der Kommandozeile. Der fremde Lauf wurde nicht angefasst.
- **[Regel 3] Chromium fehlte:** mit `npx playwright install chromium` nachgeladen (nur Browser, keine npm-Abhängigkeit).
- Die Verify-Befehle im Plan wechseln in den Haupt-Checkout. Sie wurden stattdessen im Worktree ausgeführt.
- Die Abnahme lief mit `--workers=2`.
- STATE.md und ROADMAP.md nicht angefasst (Sache des Orchestrators).

## Self-Check: PASSED

- `test/e2e/auth.spec.js` geändert, `git show --stat` zeigt nur diese Datei (13 Einfügungen, 9 Löschungen).
- Commit `12e0130` vorhanden, nicht gepusht.
