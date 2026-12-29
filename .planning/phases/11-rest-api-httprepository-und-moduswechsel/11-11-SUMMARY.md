---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 11
subsystem: ui
tags: [moduswechsel, servermodus, repository, einstellungen, sync]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: openPageRepository(account) und Weiche openRepositoryFor (Plan 10), HttpRepository (Plan 08)
provides:
  - Alle Seiten und die Befehlspalette wählen die Datenquelle am Konto-Objekt
  - Lokale Datenfunktionen (Export, Import, Löschen, Sicherungs-Erinnerung) im Servermodus ausgeblendet
  - Quelltext-Test gegen direkte openRepository-Aufrufe in Seiten-Code
affects: [11-12, 13]

tech-stack:
  added: []
  patterns:
    - "Seiten-Code öffnet Repositories nur über openPageRepository(account)"
    - "Nur lokal nutzbare Bereiche starten hidden und werden nach dem Verdrahten eingeblendet"

key-files:
  created:
    - test/unit/mode-call-sites.test.mjs
    - test/e2e/settings-daten.spec.js
  modified:
    - src/pages/board.js
    - src/pages/contacts.js
    - src/pages/dashboard.js
    - src/pages/settings.js
    - src/app/palette.js
    - settings.html
    - test/e2e-server/auth-server.spec.js
    - test/unit/budget.test.mjs

key-decisions:
  - "Moduskriterium in den Seiten ist allein account.mode === 'server'; Gäste im Server-Build behalten den Datenbereich"
  - "data-settings.js wird dynamisch und nur lokal geladen; eingeblendet wird #daten erst nach dem Verdrahten"
  - "Budgets für board, contacts und dashboard auf Messwert (LF) plus 10 % gesetzt, wie im Plan vorgegeben"

patterns-established:
  - "Anker-Sprung auf verzögert eingeblendete Abschnitte: nach dem Einblenden scrollIntoView und Fokus auf die Überschrift, zusätzlich bei hashchange"

requirements-completed: [SYNC-09, SYNC-01]

duration: ca. 25min
completed: 2026-12-29
---

# Phase 11 Plan 11: Moduswahl auf allen Seiten Summary

**Board, Kontakte, Übersicht, Einstellungen und Befehlspalette nutzen openPageRepository(account); im Servermodus sind Export, Import, Löschen und Sicherungs-Erinnerung nicht erreichbar.**

## Performance

- **Duration:** ca. 25 min
- **Completed:** 2026-12-29
- **Tasks:** 2
- **Files modified:** 10

## Accomplishments

- Die fünf Aufrufstellen laufen über die eine Weiche; ein Quelltext-Test verhindert die Rückkehr direkter IndexedDB-Öffnungen (T-11-39).
- `#daten` wird mit `hidden` ausgeliefert und nur lokal verdrahtet und eingeblendet (T-11-40).
- `/settings#daten` springt lokal weiterhin zum Abschnitt und fokussiert dessen Überschrift.
- Die Übersicht zeigt im Servermodus keine Sicherungs-Erinnerung.

## Task Commits

1. **Task 1: Aufrufstellen auf openPageRepository umstellen** - `3b0da7f` (test, rot), `b4788fd` (feat, grün)
2. **Task 2: Datenbereich im Servermodus ausblenden, Budgets** - `703a2d2` (feat)

## Verifikation

- `npm run test:unit`: 630 bestanden, 0 fehlgeschlagen; `npm run lint` sauber.
- Lokale E2E: `settings-daten.spec.js` (3), `--grep "export|import"` (18) und ein gezielter Lauf über data, settings, dashboard, palette, a11y, contacts, board und passende Specs (305) bestanden.
- Server-E2E: `auth-server.spec.js` komplett grün (19).
- Einmalige, danach gelöschte Rauchprobe im Servermodus: Übersicht, Board, Kontakte und `/settings#daten` samt Befehlspalette legen keine IndexedDB an, keine Konsolenfehler, Datenbereich und Erinnerung unsichtbar.
- Die vollständige lokale Suite (`npx playwright test --project=edge` ohne Filter) wurde wegen knappen Speichers nicht ausgeführt.

## Decisions Made

Siehe `key-decisions` im Frontmatter.

## Deviations from Plan

**1. Keine Palette-Befehle zum Ausblenden vorhanden**
- **Found during:** Task 1
- **Issue:** Der Plan verlangt, Befehle mit Ziel `#daten`, Export, Import oder Löschen im Servermodus nicht zu registrieren. `palette.js` enthält keinen solchen Befehl; `openSettings` zeigt auf `/settings` ohne Anker.
- **Fix:** Nichts zu ändern. Dasselbe gilt für Navigationslinks innerhalb der Einstellungen: Es gibt keine auf `#daten`.

**2. Überschrift `#set-data` erhält `tabindex="-1"` direkt in settings.html**
- **Found during:** Task 2
- **Issue:** Die Überschrift muss programmatisch fokussierbar sein; der Plan lässt den Ort offen.
- **Fix:** Attribut im Markup.

---

**Total deviations:** 2 kleine Klarstellungen, kein Mehrumfang.

## Issues Encountered

- **Budget und Zeilenenden:** Mit dem CRLF-Checkout lagen board, contacts und dashboard über dem Budget (119576, 64592, 57646 B); mit LF lagen sie noch knapp darunter (118719, 64078, 57196 B). Da der Hauptcheckout CRLF nutzt, wurden die Budgets angehoben (128, 69, 62 KB) und im Testkommentar begründet. settings.html blieb im Budget.
- Der Budget-Test misst die Bytes des Arbeitsverzeichnisses und hängt damit von `core.autocrlf` ab. Eine Normalisierung auf LF im Test würde das beheben (nicht Teil dieses Plans).

## Known Stubs

Keine.

## Next Phase Readiness

- Angemeldete Nutzer arbeiten im Browser auf dem Server-Board.
- Hilfe- und Datenschutzseiten verweisen weiter auf `/settings#daten`; im Servermodus führt der Link auf die Einstellungen ohne Datenbereich (laut UI-SPEC §6 Thema von Phase 13).

## Self-Check: PASSED

- `test/unit/mode-call-sites.test.mjs` und `test/e2e/settings-daten.spec.js` vorhanden.
- Commits `3b0da7f`, `b4788fd`, `703a2d2` im Log.
