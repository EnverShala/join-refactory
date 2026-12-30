---
phase: 14-h-rtung-und-abnahme
plan: 19
subsystem: e2e-tests
tags: [playwright, server-e2e, a11y, layout, konflikt]
requires: ["14-18"]
provides:
  - "test/e2e-server/hardening-ui.spec.js: E2E-Nachweise D-04, D-05, 13-IN-03, 13-IN-09, 13-IN-11"
affects: [14-21]
key-files:
  created:
    - test/e2e-server/hardening-ui.spec.js
  modified: []
decisions:
  - "CONTACT_LINKED wird echt vom Server ausgelöst: Nur die Antwort von /api/contacts/linked ist leer gestellt, damit die Seite den Konto-Kontakt für frei hält"
  - "styles/components/dialog.css bleibt unverändert, der Spalten-Dialog hat den Sollabstand bereits"
requirements: [ACC-07]
metrics:
  tasks: 2
  completed: 2026-12-30
---

# Phase 14 Plan 19: E2E-Nachweise der UI-Fixes Summary

Die neue Server-Spec `hardening-ui.spec.js` belegt mit 20 Tests die UI-Fixes aus 14-12 bis 14-15; Produktivcode musste dafür nicht geändert werden.

## Umgesetzt

| Task | Inhalt | Commit |
|------|--------|--------|
| 1 | Task-Fuß bei 320×568 und 375×667 (DE, EN, drei und vier Aktionen), Abstand Hinweis zu Inhalt | `test(14-19): Task-Fuß und Hinweis-Abstand messen` |
| 2 | Boot-Fehler, Übersicht-Knopf, Spalten-Dialog, Label-Konflikt, CONTACT_LINKED, Kopfzeile, „Trotzdem löschen“ | `test(14-19): Zustände aus D-05, 13-IN-03, 13-IN-09 und 13-IN-11 belegen` |

## Messergebnisse

- Task-Fuß: kein Button mit `scrollWidth > clientWidth`, Höhe höchstens 72 px, „Löschen“ und „Archivieren“ mindestens 44×44.
- Hinweis zu Inhalt: 16 px (±1) im Kontakt- und im Spalten-Dialog, jeweils 375×667 und 1440×900. Keine CSS-Änderung nötig.

## Verifikation

- `npm run test:e2e:server -- hardening-ui.spec.js --workers=2`: 20 bestanden, 0 fehlgeschlagen (38,6 s, unter der pw-Sperre; die Konfiguration nutzt 1 Worker).
- `npx eslint test/e2e-server/hardening-ui.spec.js`: Exit 0 auf dem Endstand.
- `grep -c waitForTimeout`: 0.

## Abweichungen vom Plan

**1. [Regel 3 - Blockierend] CONTACT_LINKED anders erzeugt als im Plan**
- **Problem:** Die Registrierung verknüpft keinen bestehenden Kontakt mit gleicher E-Mail, sie legt immer einen eigenen an (`account.spec.js`, D-01/D-02). Ein freier Kontakt lässt sich so nicht nachträglich verknüpfen.
- **Lösung:** Nutzer B bearbeitet den Konto-Kontakt von Nutzer A, `/api/contacts/linked` liefert dabei eine leere Liste. Das PATCH mit geänderter E-Mail beantwortet der echte Server mit 409 `CONTACT_LINKED`.

**2. `dialog.css` nicht geändert**
- Laut Plan nur bei Abweichung; die Messung ergab keine.

**3. Zwischenstand von Task 1**
- Der erste Commit enthält den Layout-Teil mit zwei Lint-Meldungen (ungenutztes `document`-Global und `deleteDialog`); der zweite Commit behebt sie.

**4. Commit-Trailer**
- Der Auftrag nannte „Claude Opus 5.5“. Verwendet ist „Claude Sonnet 5.6“ nach der Attributionsvorgabe der Sitzung (wie in 14-12 bis 14-18).

## Known Stubs

Keine.

## Threat Flags

Keine. T-14-47 ist umgesetzt: Namen mit `RUN`, angelegte Daten werden in `afterAll` gelöscht. Die Konto-Kontakte der beiden Testnutzer bleiben wie in `account.spec.js` bestehen.

## Für MORNING-CHECKS

- Commit-Trailer weicht vom Auftrag ab (Abweichung 4).
- Die volle Server-Suite lief in diesem Plan nicht. Die neue Spec legt Spalten, Aufgaben und Kontakte im geteilten Board an und räumt sie auf; der nächste volle Lauf sollte sie einschließen.
- Nicht per E2E gemessen und weiter manuell anzusehen: 8 px Abstand im Boot-Fehler-Block und Knopf in Blockbreite unter 640 px; Boot-Fehler auf Kontakte und Einstellungen.

## Self-Check: PASSED

- `test/e2e-server/hardening-ui.spec.js` vorhanden, beide Commits im Log.
