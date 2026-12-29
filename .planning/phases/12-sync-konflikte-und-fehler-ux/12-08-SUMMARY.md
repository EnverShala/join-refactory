---
phase: 12-sync-konflikte-und-fehler-ux
plan: 08
subsystem: ui
tags: [contacts, conflict, sync, a11y, focus, busy-guard]

requires:
  - phase: 12-sync-konflikte-und-fehler-ux (Plan 03)
    provides: "notify mit Aktionen, appendNoticeText, guard/isBusy"
  - phase: 12-sync-konflikte-und-fehler-ux (Plan 04)
    provides: "Texte conflict.*, sync.*, .contact-row.is-remote-changed"
  - phase: 12-sync-konflikte-und-fehler-ux (Plan 05)
    provides: "ConflictError reason 'gone', Draft.pendingId"
provides:
  - "Konflikt-UX im Kontakt-Dialog (erneut anwenden / Stand laden)"
  - "Fokus-erhaltende Übernahme fremder Änderungen mit Hervorhebung"
  - "initContacts liefert highlightRemote, takeFocusMessage, reloadAll, setApplyGate, retryPending, settled"
affects: [12-10, 12-12]

tech-stack:
  added: []
  patterns: ["Sitzungszähler formSession: späte Antworten verändern keinen neu geöffneten Dialog", "Zweiphasige Übernahme: laden, Sperre prüfen, synchron tauschen"]

key-files:
  created: []
  modified:
    - src/app/contacts/controller.js

key-decisions:
  - "Die Basis-Version bleibt nach 409; nur 'erneut anwenden' setzt sie auf currentVersion"
  - "Fokus wird nur versetzt, wenn er auf dem entfernten Element lag; die Meldung entsteht auch, wenn nur der ausgewählte Kontakt verschwand"
  - "Ein laufender eigener Schreibvorgang sperrt die Übernahme im Controller selbst (D-05)"

requirements-completed: []
completed: 2026-12-29
---

# Phase 12 Plan 08: Kontaktseite für Sync und Konflikte Summary

**Der Kontakt-Dialog bietet bei 409 "erneut anwenden" oder "Stand laden" ohne stilles Überschreiben, und die Kontaktseite übernimmt fremde Änderungen ohne Fokusverlust.**

## Tasks

| Task | Inhalt | Commit |
|------|--------|--------|
| 1 | Konflikt-UX, Busy-Guard, eine Ausgabe, IN-08/IN-10/IN-11 | `c88c301` |
| 2 | Fokus-erhaltende Übernahme, Hervorhebung, Fokus-Ersatz, Hinweis bei remotechange | `bdee404` |

SYNC-02, SYNC-04 und SYNC-05 sind damit nur für den Controller gebaut. Die Sync-Schicht (Plan 10) und die E2E-Nachweise (Pläne 10 und 12) fehlen noch, deshalb ist keine Anforderung als erfüllt markiert.

## Eine Ausgabe (D-15)

- Entfernt: `announce(t('toast.contactSaved'))` neben dem Toast.
- `toast.contactRestored` bleibt als `announce()`: Es gibt dazu keinen Toast, also schon nur einen Kanal.
- `reportFailure` nutzt `notify` statt `toast`, damit die Meldung nicht hinter dem Dialog landet.

## Hinweise für Plan 10

- `reloadAll({ gated: true })` wartet auf die Sperre, `reloadAll()` übernimmt sofort.
- `settled()` ist zusätzlich in der Rückgabe. Vor `takeFocusMessage()` abwarten, sonst fehlt die Fokusmeldung.
- Die Übernahme wird auch während eigenen Speicherns oder Löschens zurückgestellt. `retryPending()` holt sie nach.
- `remotechange` wird nur bei `repo.remote` abonniert.

## Verifikation

- `npm run lint`, `npm run deps`, `npm run contrast` (734 Prüfungen): grün
- `node --test test/unit/contacts-undo.test.mjs test/unit/create-once.test.mjs`: 13/13
- `npm run test:unit`: 694 von 699, die 5 Fehler sind Budget-Fälle
- Akzeptanzkriterien per grep geprüft
- **Keine Playwright- und Server-Tests** (Vorgabe). Konflikt-Hinweis, Fokus, Scroll und Hervorhebung sind nicht im Browser geprüft.

## JS-Budget (Anpassung in Plan 10)

| Seite | JS B (gzip) | Anmerkung |
|-------|-------------|-----------|
| contacts | 74046 | Budget 70656, rot, bekannt; `controller.js` allein wächst gegenüber dem Basis-Commit von 5519 auf 8244 B (`gzip -9`) |
| index, login, signup | 15536 / 62158 / 64598 | rot, bekannt |
| settings | 59466 | **rot um 74 B, nicht in der Liste der bekannten Fälle** |

`settings.html` lädt `contacts/controller.js` nicht, die Überschreitung stammt also nicht aus diesem Plan. Plan 10 sollte sie mit anheben. `budget.test.mjs` wurde nicht geändert.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Speichern hing, wenn der Dialog während der Anfrage geschlossen wurde**
- `dialog.close()` auf einem geschlossenen Dialog löst kein `close` aus; das Warten darauf endete nie und die Buttons blieben gesperrt.
- Fix: nur warten, wenn der Dialog offen ist. Ein Sitzungszähler schützt zudem einen inzwischen neu geöffneten Dialog. Commit `c88c301`.

**2. [Rule 1 - Bug] Änderungsfilter lässt auch `entity: '*'` durch**
- Die Wiederherstellung aus einem anderen Tab sendet `entity: '*'`. Ein reiner Filter auf `contacts` hätte sie verschluckt. Commit `bdee404`.

**3. [Rule 2 - fehlende Funktion] `settled()` und Sperre bei eigenem Schreibvorgang**
- Plan 10 ruft `view.settled?.()` auf und übergibt für Kontakte kein `isBusy`. Commit `bdee404`.

**4. IDs aus dem Feed**
- `rowFor` nutzt `CSS.escape` (T-12-22).

### Commit-Trailer

Beide Code-Commits und dieser Commit tragen wie im Auftrag vorgegeben `Co-Authored-By: Claude Opus 5.5`. Ausgeführt hat den Plan Claude Sonnet 5.6. Die Summaries aus Welle 1 nennen deshalb Sonnet 5.6.

## Known Stubs

Keine. Die neuen Rückgabefunktionen werden erst in Plan 10 aufgerufen.

## Self-Check: PASSED

`src/app/contacts/controller.js` vorhanden; Commits `c88c301` und `bdee404` in der Historie.
