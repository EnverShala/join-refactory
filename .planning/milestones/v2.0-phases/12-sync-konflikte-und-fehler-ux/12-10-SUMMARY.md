---
phase: 12-sync-konflikte-und-fehler-ux
plan: 10
subsystem: ui
tags: [sync, polling, gate, a11y, e2e, budget]
requires:
  - phase: 12-sync-konflikte-und-fehler-ux (Pläne 01, 02)
    provides: "Feed-Route /api/changes, Poller und Sync-Logik"
  - phase: 12-sync-konflikte-und-fehler-ux (Pläne 06 bis 09)
    provides: "Apply-Gate, Hervorhebung, Fokusmeldung, remotechange-Empfänger"
provides:
  - "createSync (src/app/sync.js) mit Ereignissen status, success, enabledchange sowie refresh() und setEnabled()"
  - "primeSync(repo, scope) in src/app/page-repo.js; window.joinSync auf Board, Kontakten, Übersicht"
  - "Server-E2E-Helfer apiAs, triggerPoll, setHidden, countRequests"
affects: [12-11, 12-12, 12-13]
tech-stack:
  added: []
  patterns: ["Gate fragt die Seite beim Tausch erneut; meldet sie zurückgestellt, wird erst nach dem Nachholen hervorgehoben und angesagt"]
key-files:
  created:
    - src/app/sync.js
    - test/e2e-server/sync.spec.js
    - test/e2e-server/sync-busy.spec.js
  modified:
    - src/app/page-repo.js
    - src/pages/board.js
    - src/pages/contacts.js
    - src/pages/dashboard.js
    - test/unit/budget.test.mjs
    - test/e2e-server/helpers.js
    - test/e2e-server/move-conflict.spec.js
    - test/e2e-server/mode.spec.js
    - test/e2e/server-notices.spec.js
key-decisions:
  - "Verborgener Tab beim Laden: der Start-Cursor wird trotzdem einmal geholt (D-03), danach kein Takt (D-02)"
  - "Die Sammelansage zählt nur, was die Seite zeigt: Board alle vier Entitäten, Kontakte nur contacts, Übersicht tasks und columns"
  - "Ist die Automatik aus, hebt das online-Ereignis den Zustand offline auf, weil sonst kein Abruf ihn löschen würde"
  - "Den Zustand bestimmt die Fehlerart; meldet der Browser onLine=false, gewinnt offline"
requirements-completed: [SYNC-04, SYNC-05]
duration: 22min
completed: 2026-12-29
---

# Phase 12 Plan 10: Sync-Verdrahtung Summary

**Board, Kontakte und Übersicht übernehmen im Servermodus fremde Änderungen ohne Neuladen, warten dabei auf Drag, Dialog und Eingaben, halten Fokus und Scroll und sagen die Änderungen gesammelt an.**

SYNC-06 ist nicht als erfüllt markiert: Status-Ereignisse, `refresh()` und `setEnabled()` stehen, Banner und Schalter folgen in Plan 11.

## Tasks

| Task | Inhalt | Commit |
|------|--------|--------|
| 1 | `sync.js` und `primeSync` | `f212941` |
| 2 | Seiten verdrahtet, Budgets nachgemessen | `73c30bb` |
| 3 | E2E-Helfer, `sync.spec.js`, `sync-busy.spec.js` | `0ae2b2e` |

## Verifikation

- `npm run lint`: grün
- `npm run test:unit`: 699 von 699
- `npm run test:server:full`: 406 von 406
- Lokale E2E, einzeln: contacts 11, task-dialog 13, labels 8, archive 4, draft-restore 6, server-notices 8, alle grün
- Server-E2E, gezielt: sync 7, sync-busy 10, move-conflict, session-expiry, shared-board, mode, auth-server und contract grün
- Die vollständige statische E2E-Suite lief nicht (Aufgabe des Orchestrators)

**Nicht im Browser geprüft:** `refresh()`, `setEnabled()`, die Status-Ereignisse (haben bis Plan 11 keinen Aufrufer), der `reset`-Pfad, die 15-s-Sperre der Ansage und der Dialog-Hinweis über `remotechange` (Plan 12).

## JS-Budgets (B gzip, CRLF-Checkout)

| Seite | Messwert | Budget alt | Budget neu |
|-------|----------|------------|------------|
| board | 136117 | 128 KB | 134 KB |
| contacts | 74361 | 69 KB | 74 KB |
| index | 15536 | 12 KB | 17 KB |
| login | 62158 | 57 KB | 62 KB |
| settings | 59685 | 58 KB | 60 KB |
| signup | 64598 | 60 KB | 65 KB |

`dashboard` (62138) und das CSS aller Seiten passen unverändert. `sync.js` und `poller.js` zählen als dynamischer Import nicht.

## Deviations from Plan

**1. [Regressionslauf Task 2] `server-notices.spec.js`, zwei Konfliktfälle**
- Beide erwarteten, dass erneutes Speichern gelingt. Seit D-10 überschreibt nur "Erneut anwenden"; die Erwartungen prüfen jetzt den zweiten Konflikt und dann die Aktion.

**2. [Rule 3] `mode.spec.js` angepasst**
- Der Fall "Server nicht erreichbar" erwartete noch `board.loadError`. Seit Plan 06 zeigt das erste Laden den Boot-Fehler (UI-SPEC §10).

**3. [Rule 3] `move-conflict.spec.js` gehärtet**
- Die Tests setzen voraus, dass A von der Fremdänderung nichts weiß. Mit laufendem Takt wäre das zeitabhängig; die Abrufe mit Cursor werden dort jetzt abgebrochen.

**4. Akzeptanzkriterium "verborgener Tab beim Laden"**
- Wörtlich "kein Request an /api/changes" widerspricht D-03. Der Test verlangt genau einen Abruf (Start-Cursor) und keinen mit `since`.

**5. Spalten-Konflikt-Test**
- Das Board hinter dem Dialog wird erst durch "Aktuellen Stand laden" neu geladen, nicht schon beim Konflikt. Der Test prüft in dieser Reihenfolge; `columns.js` blieb unverändert.

**6. Gate-Lücke beim Mover (Hinweis aus Plan 06)**
- Ohne Änderung an `move.js` gelöst: `sync.js` puffert während Geste und Schreibvorgang, also erreicht den Mover keine fremde Änderung, die er ungegated nachladen würde. Ein während des Ladens begonnener Drag wird durch das Gate beim Tausch abgefangen (E2E belegt).

## Hinweise für Plan 11

- Instanz: `window.joinSync` (nur Servermodus).
- `status` kommt nur bei Zustandswechsel, `detail = { state, retryAfterMs, lastSuccess, restored }`.
- `refresh()` sagt `sync.announce.refreshed` selbst an und liefert bei Fehler `false`; den Banner-Text bei schon stehendem Banner erneut anzusagen ist Aufgabe von Plan 11.
- `setEnabled()` ist standardmäßig an; die gespeicherte Präferenz muss Plan 11 lesen und setzen.

## Offene Punkte

- Scheitert auf der Kontaktseite das Nachladen einer fremden Änderung, meldet der Controller das per Toast und holt sie erst mit der nächsten Änderung nach (Verhalten aus Plan 08).

## Known Stubs

Keine.
