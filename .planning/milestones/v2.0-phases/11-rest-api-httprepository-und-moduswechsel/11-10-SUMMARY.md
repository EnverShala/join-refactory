---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 10
subsystem: app
tags: [auth-14, sitzungsablauf, entwurf, sessionstorage, boot, 401, tdd]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: openRepositoryFor, ServerAuthGateway.onUnauthenticated (11-09)
provides:
  - expireSession, registerDraftProvider, saveDraft, takeDraft, clearDraft, loginUrlFor, DRAFT_KEY (src/app/session-expiry.js)
  - openPageRepository (src/app/page-repo.js)
  - Boot mit reason=expired und sichtbaren Ladefehlern
affects: [11-11, 11-12, 11-14]

tech-stack:
  added: []
  patterns:
    - "Ein Modul-Merker in expireSession: die erste 401 gewinnt, egal ob sie vom Gateway oder vom Repository kommt"
    - "Entwurfs-Provider merken sich beim Anmelden das Konto der Seite"

key-files:
  created:
    - src/app/session-expiry.js
    - src/app/page-repo.js
    - test/unit/session-expiry.test.mjs
  modified:
    - src/app/boot-page.js
    - test/unit/budget.test.mjs

key-decisions:
  - "Die Konto-ID des Entwurfs stammt aus der Anmeldung des Providers, der Marker ist nur Ersatz: ein anderer Tab kann ihn bis zur 401 gelöscht oder gewechselt haben"
  - "reason=expired nur, wenn der Marker vor currentAccount() mode server war und der Server erkannt wurde"
  - "Fehler aus onReady werden nach der Meldung weitergeworfen (Konsole), UNAUTHENTICATED endet still"

requirements-completed: []
completed: 2026-12-29
---

# Phase 11 Plan 10: Sitzungsablauf, Entwurfs-Speicher und Seiten-Helfer Summary

**`expireSession` sichert bei der ersten 401 einen offenen Entwurf tab-gebunden, löscht den Server-Marker und leitet mit `reason=expired` um; `openPageRepository` und der Boot sind darauf umgestellt.**

## Accomplishments

- `session-expiry.js`: Entwurf nur mit JSON-fähigen Werten (Blob, File und Puffer entfallen), `takeDraft` liefert ihn höchstens einmal und nur für dasselbe Konto und denselben Pfad. Gesperrter Speicher führt zu keiner Ausnahme.
- `page-repo.js`: `openPageRepository(account)` mit übersetzten Spaltentiteln und 401-Handler.
- `boot-page.js`: Das `ServerAuthGateway` bekommt den 401-Handler, der Guard leitet abgelaufene Server-Sitzungen mit `reason=expired` um, Fehler aus `onReady` erscheinen als `.boot-error` (bei `err.remote` mit `auth.error.network` und "Erneut versuchen"). Kein Rückfall auf IndexedDB.

`requirements-completed` bleibt leer: AUTH-14 und SYNC-09 sind erst mit 11-11 (Seiten) und 11-12 (Dialoge, Login-Hinweis) vollständig.

## Task Commits

1. **Task 1: session-expiry.js** - `fada030` (test, RED), `f605c93` (feat, GREEN)
2. **Task 2: openPageRepository und Boot** - `dd4f7d3` (feat)

## Verifikation

- `npm run test:unit`: 628 von 628 grün, davon 14 in `session-expiry.test.mjs`.
- `npm run lint`: ohne Befund.
- E2E lokal gezielt (Login, Signup, Anmeldung, Konto, CR-02): 38 von 38 grün.
- Server-E2E (`playwright.server.config.js`): 19 von 19 grün.
- Einmaliger Wegwerf-Test (nicht eingecheckt): Server-Marker ohne Sitzung auf `/board?task=abc` landet auf `/login?next=%2Fboard%3Ftask%3Dabc&reason=expired`.
- Nicht geprüft: der `err.remote`-Zweig beim Boot im Browser. Die Seiten nutzen noch das lokale Repository; das wird erst nach 11-11 erreichbar.
- Nicht ausgeführt: die vollständige E2E-Suite (Speichervorgabe im Auftrag).

## Deviations from Plan

**1. [Rule 1 - Bug] Konto-ID des Entwurfs schon beim Anmelden des Providers**
- **Gefunden bei:** Task 1
- **Problem:** Laut Plan kommt die `accountId` beim Ablauf aus `readSession()`. Hat ein anderer Tab den Marker schon gelöscht, ginge der Entwurf verloren; hat er ein anderes Konto angemeldet, bekäme dieses den Entwurf (T-11-35).
- **Lösung:** `registerDraftProvider(fn, { accountId })` merkt sich das Konto (Vorgabe: aktueller Marker). Der Marker beim Ablauf ist nur Ersatz. Mit Test.
- **Commit:** `f605c93`

**2. Größenbudgets angehoben** (vom Plan mit Messwert erlaubt)
- `session-expiry.js` im gemeinsamen Boot kostet rund 2 KB gzip je App-Seite (ohne Minifizierung, mit Kommentaren).
- Neu in KB: board 116, contacts 63, dashboard 56, login 57, settings 58, signup 60. Messwerte stehen im Kommentar von `test/unit/budget.test.mjs`.
- **Commit:** `dd4f7d3`

## TDD Gate Compliance

Task 1 hat getrennte RED- und GREEN-Commits. Task 2 war nicht als TDD geplant.

## Hinweise für die Folgepläne

- 11-11: Bis zur Umstellung der Seiten sieht ein Server-Konto weiter ein leeres lokales Board (Zwischenstand aus 11-09). `openPageRepository` zieht `open-for-account.js` in die Seiten; die Budgets erneut messen.
- 11-12: `registerDraftProvider` erst nach dem Boot der Seite aufrufen (dann steht das Konto im Marker) oder `accountId` mitgeben. Der Provider liefert den Entwurf ohne `accountId`, `path` und `savedAt`; diese ergänzt `expireSession`. `fields` darf nur einfache Objekte, Arrays und Primitive enthalten, `Set` oder `Map` würden entfallen.
- 11-12: `clearDraft()` beim Abmelden fehlt noch (T-11-35).

## Commit-Trailer

Die Commits tragen laut Auftrag `Co-Authored-By: Claude Opus 5.5`. Ausgeführt wurde der Plan von Claude Sonnet 5.6. Nichts wurde gepusht.

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: `src/app/session-expiry.js`, `src/app/page-repo.js`, `test/unit/session-expiry.test.mjs`
- Commits vorhanden: `fada030`, `f605c93`, `dd4f7d3`
