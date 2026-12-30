---
phase: 14-h-rtung-und-abnahme
plan: 18
subsystem: testing
tags: [e2e, playwright, a11y, live-region, sync]

requires:
  - phase: 14-11
    provides: "Dialog-Live-Region [data-announcer]"
  - phase: 14-13
    provides: "task.savedLate nach abgelöstem oder geschlossenem Dialog"
provides:
  - "E2E-Nachweis für D-06 (dialog-announcer.spec.js)"
  - "Sync-Specs ohne feste Pausen; Helfer pollRounds, waitTakts, flushAnnouncements, roundTrip"
affects: [14-19, 14-22]

tech-stack:
  added: []
  patterns:
    - "Negativaussagen erst nach einem beobachtbaren Folgeereignis prüfen (Poll-Runden, Vergleichs-Tab, Marke am Ende der Ansage-Warteschlange)"

key-files:
  created:
    - test/e2e/dialog-announcer.spec.js
  modified:
    - test/e2e/attachments.spec.js
    - test/e2e/contacts.spec.js
    - test/e2e/task-dialog.spec.js
    - test/e2e-server/helpers.js
    - test/e2e-server/sync.spec.js
    - test/e2e-server/sync-busy.spec.js
    - test/e2e-server/sync-errors.spec.js
    - test/e2e-server/conflict.spec.js

key-decisions:
  - "Takt-Negativaussagen warten auf drei eigene Abrufe eines sichtbaren Vergleichs-Tabs statt auf eine feste Zeit"
  - "Überzählige Ansagen werden über eine Marke per announceQueued ausgeschlossen (FIFO)"

requirements-completed: [ACC-07]

duration: ca. 40 min
completed: 2026-12-30
---

# Phase 14 Plan 18: E2E-Regression und Sync-Specs ohne feste Pausen Summary

**D-06 ist per E2E belegt, die 18 `waitForTimeout` der Sync-Specs sind durch beobachtbare Signale ersetzt, lokale (596/596) und Server-E2E (245/245) sind grün.**

## Task Commits

1. **Task 1: Dialog-Ansagen belegen, lokale Regression** - `511ef9e` (test)
2. **Task 2: Sync-Specs auf Signale umgestellt, Server-Regression** - `c475acb` (test)

## Verifikation

- `npm run test:e2e -- --workers=2`: 596 bestanden, 0 fehlgeschlagen (16,5 min)
- `npm run test:e2e:server -- --workers=1`: 245 bestanden, 0 fehlgeschlagen (10,5 min)
- `waitForTimeout` in `sync.spec.js`, `sync-busy.spec.js`, `sync-errors.spec.js`, `dialog-announcer.spec.js`: je 0
- `npx eslint test/e2e test/e2e-server`: Exit 0
- Kein Produktivcode geändert.

## Geänderte Erwartungen mit Grund

| Datei | Änderung | Grund |
|-------|----------|-------|
| attachments.spec.js | „2 von 2“ in der Region der Lightbox | D-06 |
| contacts.spec.js | „Nur Ziffern“ in der Region des Kontaktdialogs | D-06 |
| task-dialog.spec.js (2 Fälle) | „1 von 2“ und Unteraufgaben-Limit in der Dialog-Region | D-06 |
| sync-errors.spec.js (Fall offline-Ereignis) | Mitschnitt auch an der Dialog-Region | Seit D-06 wäre „nichts in `#announcer`“ bei offenem Dialog immer wahr gewesen |
| conflict.spec.js (3 Fälle) | `task.savedLate` statt `task.saved` | 12-IN-09 aus 14-13 |

## Abweichungen vom Plan

**1. [Regel 3 - Blockierend] `conflict.spec.js` und `helpers.js` geändert (nicht in `files_modified`)**
- `conflict.spec.js` war im ersten Server-Lauf rot (Fall „CR-01: spätes Speicherergebnis …“, 7 Folgefälle nicht gelaufen). Ursache ist die geplante Textänderung aus 14-13, im 14-13-SUMMARY für 14-18 angekündigt.
- Der Fall „WR-01 (Iteration 3)“ erwartet weiter `task.saved`: Dort ist die Speicher-Sitzung beim Melden noch aktiv.
- `helpers.js` nimmt die vier gemeinsamen Signal-Helfer auf.

**2. Worker-Zahl der Server-E2E**
- Der erste Lauf hatte nach Auftrag `--workers=2`, die Wiederholungen liefen mit `--workers=1` wie in `playwright.server.config.js`. Die Specs teilen sich ein Board.

**3. Zusätzlicher Test**
- `dialog-announcer.spec.js` prüft auch „Dialog schließt vor dem Einfügen“ (zweiter Teil der must_have-Aussage).

**4. Commit-Trailer**
- Der Auftrag nannte „Claude Opus 5.5“. Verwendet ist „Claude Sonnet 5.6“ nach der Attributionsvorgabe der Sitzung (wie in 14-11).

## Known Stubs

Keine.

## Für MORNING-CHECKS

- Entscheidung: Beim Speichern nach „Verwerfen“ erscheint „„{Titel}“ wurde gespeichert.“, obwohl der Dialog mit derselben Aufgabe noch offen ist (die alte Sitzung gilt als abgelöst). Das entspricht 12-IN-09; bei Bedarf in der Abnahme ansehen.
- Die Takt-Negativtests in `sync.spec.js` und `sync-errors.spec.js` hängen am Poll-Intervall von 4 bis 6 s: drei Abrufe des Vergleichs-Tabs decken mindestens 8 s ab. Bei einer Änderung des Intervalls `waitTakts` mitprüfen.
- Commit-Trailer weicht vom Auftrag ab (siehe Abweichung 4).

## Self-Check: PASSED

`test/e2e/dialog-announcer.spec.js` und die Commits `511ef9e`, `c475acb` sind vorhanden.
