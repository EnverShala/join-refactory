---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 14
subsystem: testing
tags: [playwright, e2e-server, sync-09, sync-03, auth-14, axe, sitzungsablauf]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: Sitzungsablauf und Entwurf (11-10, 11-12), Server-E2E-Helfer (11-13)
provides:
  - Server-E2E für Datenquellen-Trennung, Verschiebe-Konflikt und Sitzungsablauf
  - holdSessionExpiry() gegen den falschen Sitzungsablauf beim Abmelden
affects: [phase-12, phase-14]

tech-stack:
  added: []
  patterns:
    - "Bewusstes Abmelden sperrt expireSession; nur bei gescheitertem Abmelden wird die 401 nachgeholt"
    - "Wettläufe im E2E über page.route festhalten und gezielt freigeben, nicht über Wartezeiten"
    - "axe erst messen, wenn der Dialog volle Deckkraft hat"

key-files:
  created:
    - test/e2e-server/mode.spec.js
    - test/e2e-server/move-conflict.spec.js
    - test/e2e-server/session-expiry.spec.js
  modified:
    - src/app/session-expiry.js
    - src/app/shell.js
    - src/pages/board.js
    - test/e2e-server/auth-server.spec.js
    - test/unit/session-expiry.test.mjs

key-decisions:
  - "Während des Abmeldens ist eine 401 kein Sitzungsablauf"
  - "Ein Task-Entwurf ersetzt beim Boot des Boards den URL-Abgleich"

requirements-completed: [SYNC-09, SYNC-03, AUTH-14]

duration: ca. 30min
completed: 2026-12-29
---

# Phase 11 Plan 14: Ende-zu-Ende-Nachweise für Moduswechsel, Konflikt und Sitzungsablauf Summary

**17 neue Server-E2E belegen die Datenquellen-Trennung, den Verschiebe-Konflikt und den Sitzungsablauf mit Entwurf; dabei wurden zwei Produktfehler gefunden und behoben.**

## Accomplishments

- `mode.spec.js` (4 Tests): Gast ohne `/api`-Request, Konto ohne `join-*`-IndexedDB, Wechsel Gast/Konto ohne Vermischung, Server unerreichbar ohne lokalen Rückfall.
- `move-conflict.spec.js` (5 Tests): 409 bei Tastatur und Drag mit Rollback, Meldung genau einmal und Fokus auf derselben Karte; schnelle Folgen mit version + 4; Fremdlöschung.
- `session-expiry.spec.js` (8 Tests): Task- und Kontakt-Dialog, Konflikt und Löschung nach der Rückkehr, anderes Konto, fremdes `next`, axe in DE und EN.

## Task Commits

1. **Zusatzauftrag: Abmelden mit laufender Anfrage** - `1f44084` (fix)
2. **Task 1: Moduswechsel** - `f479da5` (test)
3. **Task 2: Verschiebe-Konflikt** - `8c04916` (test)
4. **Task 3: Sitzungsablauf** - `1550333` (fix), `8fd71f8` (test), `e95bd6d` (test)

## Phasen-Gate

| Prüfung | Ergebnis |
|---|---|
| `npm run test:fast` (Lint, Kontrast, Abhängigkeiten, Unit, Server) | grün; Unit 633/633, Server 382/382 |
| `npm run test:server:full` | grün, 382/382 |
| `npm run test:e2e:server` | grün, 87/87 (letzter Lauf) |
| Lokal gezielt: `draft-restore.spec.js`, `task-dialog.spec.js` | 19/19 |

`npm test` wurde nicht als Ganzes ausgeführt: Die darin enthaltene lokale E2E-Suite und `test:perf` übernimmt laut Auftrag der Orchestrator. Das Phasen-Gate ist erst mit diesem Lauf vollständig.

Der erste vollständige Server-Lauf hatte 1 Fehlschlag (axe-Kontrast im Dialog, EN). Ich führe ihn auf die Messung während der Einblendung zurück; nach dem Warten auf volle Deckkraft liefen die axe-Fälle 10/10 und der Gesamtlauf 87/87.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] "Sitzung abgelaufen" beim Abmelden** (Zusatzauftrag aus 11-13)
- **Ursache, nachgestellt:** Eine noch laufende Datenanfrage bekommt nach dem Beenden der Serversitzung eine 401, bevor die Logout-Antwort ankommt; `expireSession()` leitete mit `reason=expired` um. Der neue E2E schlug vor der Korrektur genau so fehl.
- **Lösung:** `holdSessionExpiry()`, im Logout-Pfad vor dem Request gesetzt. Scheitert das Abmelden, wird die 401 nachgeholt.
- **Verifikation:** 3 Unit-Tests; der neue und der früher sporadische E2E liefen mit `--repeat-each=5` durchgehend grün.
- **Commit:** `1f44084`

**2. [Rule 1 - Bug] Doppelte Meldung bei gelöschter Aufgabe nach der Rückkehr** (in 11-12 als offen vermerkt)
- Neben `draft.taskGone` erschien der Toast `server.gone.task`. `board.js` stellt jetzt den Entwurf wieder her, statt vorher die URL abzugleichen. Commit `1550333`

### Auslegungen des Plans

- **Vier Tastatur-Verschiebungen:** Greifen ist während eines laufenden Schreibvorgangs gesperrt (bestehendes Verhalten). Der Test greift deshalb so früh wie möglich erneut. Echte Überlappung prüft ein zusätzlicher Test über das Verschieben-Menü bei angehaltenem Server.
- **Anderes Konto:** mit dem Kontakt-Entwurf geprüft, weil ein Task-Pfad mit `?task=` ohnehin die Detailansicht öffnet.
- **Server unerreichbar:** Bei komplett gesperrter API erscheint `auth.error.network`. Antwortet die Anmeldung und fehlen nur die Daten, zeigt das Board seinen Ladefehler (`board.loadError`); beides ohne lokalen Rückfall.

## Offene Punkte

- Die manuellen Prüfungen (NVDA/VoiceOver, keepalive) stehen in `.planning/MORNING-CHECKS.md`.
- Ein Abmelden in einem anderen Tab ist durch die Sperre nicht abgedeckt (sie gilt je Seite); nicht getestet.
- Aus 11-12 unverändert: Der Kontakt-Dialog fragt beim Schließen nicht nach "Änderungen verwerfen?".

## Commit-Trailer

Die Commits tragen laut Auftrag `Co-Authored-By: Claude Opus 5.5`. Ausgeführt wurde der Plan von Claude Sonnet 5.6. Nichts wurde gepusht.

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: `test/e2e-server/mode.spec.js`, `test/e2e-server/move-conflict.spec.js`, `test/e2e-server/session-expiry.spec.js`
- Commits vorhanden: `1f44084`, `f479da5`, `8c04916`, `1550333`, `8fd71f8`, `e95bd6d`
