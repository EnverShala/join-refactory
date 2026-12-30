---
phase: 14-h-rtung-und-abnahme
plan: 21
subsystem: testing
tags: [axe, a11y, wcag22aa, kontrast, playwright, server-e2e]

requires:
  - phase: 14-19
    provides: "Zustände aus hardening-ui.spec.js (CONTACT_LINKED, Boot-Fehler, Übersicht)"
  - phase: 14-20
    provides: "Stand der Server-E2E"
provides:
  - "scan, setPrefs, COMBOS und A11Y_TAGS in test/e2e-server/helpers.js"
  - "axe-Matrix der Seiten-Zustände (acc07-a11y-pages.spec.js) in DE/EN × Hell/Dunkel"
  - "axe-Matrix der Dialog-Zustände (acc07-a11y-dialogs.spec.js) in DE/EN × Hell/Dunkel"
affects: [14-22]

tech-stack:
  added: []
  patterns:
    - "Neue axe-Specs nutzen scan(page, label) und COMBOS aus helpers.js; das Label nennt Zustand und Kombination"
    - "Fehler- und Erfolgszustände, die Server-Limits oder das geteilte Board berühren, werden gemockt"

key-files:
  created:
    - test/e2e-server/acc07-a11y-pages.spec.js
    - test/e2e-server/acc07-a11y-dialogs.spec.js
  modified:
    - test/e2e-server/helpers.js
    - test/e2e-server/data-a11y.spec.js
    - styles/10-tokens.css

key-decisions:
  - "Kontrast-Manifest unverändert: alle Paare aus dem UI-SPEC standen schon drin (D-23)"
  - "Import-Duplikat und -Erfolg, Konto-löschen-Fehler, falscher Code und 429 sind gemockt"

requirements-completed: [ACC-07]

duration: ca. 20 min
completed: 2026-12-30
---

# Phase 14 Plan 21: axe-Matrix und Kontrast-Nachweis Summary

**Alle neuen Seiten- und Dialog-Zustände aus UI-SPEC §10 sind in DE/EN × Hell/Dunkel ohne axe-Verstoß (WCAG 2.0 bis 2.2 AA); `npm run contrast` meldet 734 Prüfungen, alle AA.**

## Task Commits

1. **Task 1: Gemeinsames scan(), Seiten-Matrix, Kontrast-Nachweis** - `cde672f` (test)
2. **Task 2: Dialog-Matrix** - `397ac32` (test)

## Ergebnisse

| Prüfung | Ergebnis |
|---------|----------|
| `data-a11y.spec.js` und `acc07-a11y-pages.spec.js` (Edge, 2 Worker) | 66 bestanden, 0 fehlgeschlagen |
| `acc07-a11y-dialogs.spec.js` (Edge) | 45 bestanden, 0 fehlgeschlagen |
| `npm run contrast` | 734 Prüfungen, alle AA |
| Unit-Tests (inkl. Budget) | 790 bestanden |
| `npm run lint` | ohne Meldungen |

- **axe-Verstöße:** keine. Deshalb wurde kein Produktivcode geändert und es gibt keine axe-Ausnahmen.
- **Ergänzungen im Kontrast-Manifest:** keine. `tools/contrast-pairs.mjs` ist unverändert.
- **`--tint-remote`:** Kommentar über dem Token ergänzt, Wert unverändert (D-05, D-23).

## Abdeckung

- **Seiten:** Registrierung (Code-Feld leer und mit Fehler), Login-Sperre 429, Sitzungsablauf-Hinweis, Board-Banner offline, Server und Rate, Sync-Popover, Hervorhebung, Boot-Fehler Board und Übersicht, Übersicht mit Automatik aus und mit Banner, Einstellungen Daten-Abschnitt.
- **Dialoge:** Task (Versionskonflikt, fremde Änderung, gelöscht, Toast im Dialog), Labels und Spalten (je Konflikt und Lösch-Konflikt), Kontakt-Detail (eigener, verknüpfter, freier Kontakt), Kontakt-Konflikt, `CONTACT_LINKED`, Kontakt-Lösch-Konflikt, Import (leer, Fehler, Vorschau, Duplikat, Erfolg), Konto löschen (leer, Feldfehler, Serverfehler).
- **`data-a11y.spec.js`:** nutzt die gemeinsamen Helfer; `DIALOG_COMBOS` entfällt, alle Zustände laufen in allen vier Kombinationen.

## Abweichungen vom Plan

**1. [Regel 3 - Blockierend] `data-a11y.spec.js`: Konto-löschen-Fehlversuch gemockt**
- Mit vier statt zwei Kombinationen wären vier echte Fehlversuche entstanden. Der Plan verlangt hier gemockte Fehlversuche wegen des Login-Limits.

**2. Commit-Trailer**
- Der Auftrag nannte „Claude Opus 5.5“. Verwendet ist „Claude Sonnet 5.6“ nach der Attributionsvorgabe der Sitzung (wie in 14-17 bis 14-20). Der erste, noch nicht gepushte Commit wurde dafür einmal geändert.

Die Verifikation lief in zwei getrennten Aufrufen statt in einem, jeweils unter der pw-Sperre.

## Known Stubs

Keine.

## Threat Flags

Keine.

## Für MORNING-CHECKS

- ACC-07 (axe, Kontrast): in Edge nachgewiesen, keine Verstöße. Firefox und WebKit liefen für diese Matrix nicht (laut Plan nur Edge).
- axe prüft Kontrast auf Glasflächen nicht zuverlässig; dafür gilt das Manifest-Gate. Screenreader- und Sichtprüfungen bleiben manuell.
- Die Hervorhebung wird im Test per `MutationObserver` über die 2 s hinaus festgehalten, damit axe sie sicher misst (Muster aus `sync-a11y.spec.js`).
- Die volle Server-Suite lief in diesem Plan nicht.
- Commit-Trailer weicht vom Auftrag ab (Abweichung 2).

## Self-Check: PASSED

- `test/e2e-server/acc07-a11y-pages.spec.js` und `acc07-a11y-dialogs.spec.js` vorhanden, Commits `cde672f` und `397ac32` im Log.
