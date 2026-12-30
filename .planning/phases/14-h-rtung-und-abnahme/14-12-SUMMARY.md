---
phase: 14-h-rtung-und-abnahme
plan: 12
subsystem: sync
tags: [sync, poller, backoff, barrierefreiheit, uebersicht]
requires:
  - phase: 14-02
    provides: Vorarbeiten der Welle 1
provides:
  - Backoff mit Jitter im Poller
  - lookupOnly-Kennzeichen in Änderungsereignissen und changeAction() im Board
  - Sichtbarkeitsregel des Übersicht-Knopfs (paintRefresh)
affects: [14-18, 14-19]
tech-stack:
  added: []
  patterns: [Listener-Entscheidung als reine exportierte Funktion, createSync mit Fake-Umgebung in node:test]
key-files:
  created: []
  modified:
    - src/data/poller.js
    - src/app/sync.js
    - src/app/sync-status.js
    - src/board/controller.js
    - test/unit/poller.test.mjs
    - test/unit/sync-logic.test.mjs
    - test/unit/board-render-logic.test.mjs
key-decisions:
  - "Jitter im Backoff ±20 %, auch über die 60-s-Obergrenze hinaus; Retry-After bleibt Untergrenze"
  - "Ein abgelöster Abruf wird bei „Jetzt aktualisieren“ einmal nachgeholt; danach wird in jedem Fall neu geladen"
  - "Kein pauschales sync.announce.refreshed in sync-status.js bei Ergebnis false (es würde einen Fehlschlag als Erfolg melden)"
requirements-completed: [ACC-07]
duration: ca. 10 min
completed: 2026-12-30
---

# Phase 14 Plan 12: Sync-, Poller- und Statuszeilen-Befunde Zusammenfassung

**Der Poller streut seinen Backoff, das Board lädt nach Reset und „Jetzt aktualisieren“ nur noch einmal, und der Übersicht-Knopf folgt der Zustandstabelle aus UI-SPEC §5.**

## Aufgaben und Commits

1. **Task 1: Poller-Jitter, Retry-After, Neuladen** – `88ea542` (test, RED), `121a791` (fix, GREEN)
2. **Task 2: Übersicht-Knopf, stilles Ende, 11-IN-05** – `82d76ac` (fix)

## Ergebnis je Befund

- **12-IN-01:** `emitChanges(..., { lookupOnly: true })` nach beiden vollen Neuladungen; `changeAction()` in `src/board/controller.js` lädt bei `lookupOnly` nicht. Die Prüfung liegt vor `mover.shouldDefer`, damit auch nach einer Geste nicht erneut geladen wird. Die Filteroptionen (`toolbar.js`) ziehen weiter nach.
- **12-IN-02:** `refreshNow` holt einen von `wake()` abgelösten Abruf einmal nach. Der Rückgabevertrag von `refresh()` steht im JSDoc.
- **12-IN-03:** `setState` meldet eine neue Wartezeit auch bei unverändertem Zustand; `render()` zieht den Bannertext ohne Ansage nach.
- **12-IN-04:** Backoff mit ±20 % Streuung über das vorhandene `random`.
- **D-05:** `paintRefresh()` greift nur bei `scope === 'dashboard'` auf `[data-sync-line] [data-action="sync-refresh"]` zu. Der Diff von `sync-status.js` ändert keine Zeile, die `#sync-button` oder die Popover-Knöpfe betrifft.
- **11-IN-05:** Der Testfall existierte bereits (`test/unit/session-expiry.test.mjs`, „discardForeignDraft entfernt den Entwurf eines anderen Kontos (IN-05)“); `pages/login.js` ruft die Funktion auf. Die Datei blieb unverändert.

## Prüfungen

- `npm run lint`: Exit 0.
- `npm run test:unit`: 782 bestanden, 0 fehlgeschlagen (inklusive Budget).
- Kein Playwright- und kein Server-Testlauf (laut Plan folgt der E2E-Nachweis in 14-18 und 14-19). `sync-status.js` hat keinen Unit-Test; das DOM-Verhalten ist damit noch nicht im Browser belegt.

## Abweichungen vom Plan

**1. [Regel 1 - Fehler] Banner-Wiederholung wäre durch 12-IN-03 verstummt**
- **Problem:** Der Klick-Handler zählte Statusereignisse. Da bei „rate“ nun auch ohne Zustandswechsel Ereignisse kommen, wäre der Banner beim manuellen Aktualisieren nicht mehr angesagt worden.
- **Lösung:** Vergleich des sichtbaren Zustands (`shown`) vor und nach `refresh()`; der Zähler `statusEvents` entfiel.
- **Commit:** `82d76ac`

**2. [Regel 1 - Fehler] Keine Erfolgsansage im Klick-Handler**
- **Plan:** Bei Ergebnis ohne Statusereignis und `shown === 'ok'` `sync.announce.refreshed` ansagen.
- **Umsetzung:** Der stille Pfad ist an der Quelle in `sync.js` behoben (Nachholen und Neuladen, dort mit Ansage). `false` bei `shown === 'ok'` entsteht nach Codeprüfung nur noch bei abgelaufener Sitzung (Umleitung) oder während einer laufenden Geste (Banner folgt bei `moveidle`); dort wäre „aktualisiert“ falsch.

**3. Commit-Trailer**
- Der Auftrag nannte „Claude Opus 5.5“. Die Attributionsvorgabe der Umgebung nennt „Claude Sonnet 5.6“, das ausführende Modell. Die Commits tragen Sonnet 5.6; die drei lokalen, nicht gepushten Commits wurden dafür vor dem SUMMARY umgeschrieben.

## Bekannte Stubs

Keine.

## Für MORNING-CHECKS

- Entscheidungen zu den Abweichungen 2 und 3 bitte bestätigen.
- Manuell bzw. in 14-18/14-19 prüfen: Übersicht mit Automatik aus (Knopf sichtbar), mit Banner (nur Banner-Knopf), Fokus auf der `h1`, wenn der fokussierte Knopf verschwindet.
- Offen, außerhalb dieses Plans: Auf Kontakte (`src/app/contacts/controller.js`) und Übersicht (`src/pages/dashboard.js`) werten die Listener `lookupOnly` noch nicht aus; dort kann nach Reset oder „Jetzt aktualisieren“ weiterhin ein zweites Laden folgen. 12-IN-01 und die Plan-Vorgabe nennen nur das Board.

## Self-Check: PASSED

- Die geänderten Dateien sind in den Commits `88ea542`, `121a791` und `82d76ac` enthalten.
- `grep -c lookupOnly`: `sync.js` 6, `controller.js` 4; `grep -c paintRefresh src/app/sync-status.js`: 4.
