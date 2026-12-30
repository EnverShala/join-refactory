---
phase: 14-h-rtung-und-abnahme
plan: 20
subsystem: testing
tags: [playwright, server-e2e, firefox, webkit, cookie, keepalive]

requires:
  - phase: 14-17
    provides: "Server-Befunde in entities.mjs"
  - phase: 14-19
    provides: "hardening-ui.spec.js und Stand der Server-E2E"
provides:
  - "ALL_BROWSERS-Gate in playwright.server.config.js"
  - "test/e2e-server/two-users.spec.js (D-19 bis D-21) in Edge, Firefox und WebKit grün"
  - "Einmallauf der neun Konto-, Konflikt- und Import-Specs in Firefox und WebKit"
affects: [14-21, 14-22]

tech-stack:
  added: []
  patterns:
    - "Je Engine ein eigener Aufruf mit --project, weil alle Projekte eines Laufs eine Server-DB teilen"
    - "Fokus-Erwartungen per press('Enter') auslösen, da WebKit Knöpfe beim Mausklick nicht fokussiert"

key-files:
  created:
    - test/e2e-server/two-users.spec.js
  modified:
    - playwright.server.config.js
    - test/e2e-server/auth-server.spec.js
    - test/e2e-server/data-server.spec.js
    - test/e2e-server/dialog-errors.spec.js

key-decisions:
  - "D-20: Keine andere Base-URL nötig. Cookie verhält sich in allen drei Engines auf 127.0.0.1 gleich, Attribute unverändert"
  - "Eine Ausnahme: Gast-Import mit Anhang in Playwright-WebKit übersprungen (Engine legt keine Blobs in IndexedDB ab)"

requirements-completed: [ACC-07]

duration: ca. 40 min
completed: 2026-12-30
---

# Phase 14 Plan 20: Browser-Matrix für den Servermodus Summary

**Der Zwei-Nutzer-Ablauf samt Cookie, Versionskonflikt und keepalive-Löschen läuft in Edge, Firefox und WebKit grün; die neun Server-Specs sind in Firefox vollständig und in WebKit bis auf eine begründete Ausnahme grün.**

## Task Commits

1. **Task 1: ALL_BROWSERS-Projekte und two-users.spec.js** - `5358324` (test)
2. **Task 2: Fokus-Erwartungen und Einmallauf** - `39ad07b` (test)

## Zwei-Nutzer-Spec (Erfolgskriterium 3)

```bash
npx playwright test -c playwright.server.config.js two-users.spec.js --project=edge
ALL_BROWSERS=1 npx playwright test -c playwright.server.config.js two-users.spec.js --project=firefox
ALL_BROWSERS=1 npx playwright test -c playwright.server.config.js two-users.spec.js --project=webkit
```

| Engine | Ergebnis |
|--------|----------|
| Edge | 6 bestanden |
| Firefox | 6 bestanden |
| WebKit | 6 bestanden |

Geprüft: Sitzungscookie `httpOnly`, `sameSite: 'Lax'`, `secure: false`, ohne `__Host-`; Zuweisen; Poll; Verschieben per Tastatur; `conflict.title` beim zweiten Speichern; Löschen mit sofortigem `about:blank` (vorher existiert die Aufgabe noch, danach 404); Logout entfernt das Cookie, der alte Wert liefert 401.

`--list` ohne `ALL_BROWSERS` zeigt nur das Projekt `edge`.

## Einmallauf Firefox und WebKit

Befehl je Engine, nacheinander:

```bash
ALL_BROWSERS=1 npx playwright test -c playwright.server.config.js auth-server.spec.js account.spec.js account-delete.spec.js conflict.spec.js data-server.spec.js move-conflict.spec.js shared-board.spec.js session-expiry.spec.js dialog-errors.spec.js --project=firefox --workers=1
```

| Spec | Firefox | WebKit (Endstand) | Ursache der WebKit-Abweichung |
|------|---------|-------------------|-------------------------------|
| auth-server | 20/20 | 20/20 | Fokus nach Mausklick, vorab testseitig behoben |
| account | 7/7 | 7/7 | |
| account-delete | 6/6 | 6/6 | |
| conflict | 30/30 | 30/30 | |
| data-server | 9/9 | 8/8, 1 übersprungen | keine Blobs in IndexedDB (siehe unten) |
| move-conflict | 5/5 | 5/5 | |
| shared-board | 8/8 | 8/8 | |
| session-expiry | 8/8 | 8/8 | |
| dialog-errors | 14/14 | 14/14 | Fokus nach Mausklick, testseitig behoben |

- Erster Firefox-Lauf: 107 von 107 bestanden. „Page crashed“ trat nicht auf.
- Erster WebKit-Lauf: 98 bestanden, 2 rot (`data-server.spec.js:344`, `dialog-errors.spec.js:142`), 7 wegen `serial` nicht gelaufen. Nach den Änderungen liefen `data-server` und `dialog-errors` in WebKit mit 22 bestanden, 1 übersprungen, in Firefox mit 23 bestanden.
- Edge nach allen Änderungen: `auth-server`, `data-server`, `dialog-errors` mit 43 bestanden, 0 fehlgeschlagen.

### Engine-Ausnahmen (`test.skip`)

| Stelle | Grund |
|--------|-------|
| `data-server.spec.js`, „Rückweg: Server-Export lässt sich im Gast-Board per Ersetzen einspielen“ (nur WebKit) | Playwright-WebKit (Windows-Build, kein echtes Safari) kann keine Blobs in IndexedDB ablegen. Per Probe bestätigt: Text speichern geht, ein Blob endet mit `UnknownError: Error preparing Blob/File data to be stored in object store`. Dieselbe Ausnahme steht schon in `test/e2e/repository-idb.spec.js`. |

Kein Produktivcode geändert.

## Abweichungen vom Plan

**1. [Regel 3 - Blockierend] `dialog-errors.spec.js` zusätzlich geändert**
- „Vorher exportieren“ (DE und EN) erwartete den Fokus nach Mausklick. In `files_modified` stand die Datei nicht, die RESEARCH kannte den Fall nicht.

**2. Zweite Fokus-Stelle in `data-server.spec.js`**
- Die in der RESEARCH genannte Zeile 189 war bereits per Tastatur gelöst; betroffen war vorsorglich der erste Bestätigen-Klick („Import: Vorschau, Bestätigen“).

**3. `auth-server.spec.js`: Klick bleibt, `press('Enter')` kommt dazu**
- So prüft der 429-Test weiterhin, dass auch der Mausklick ignoriert wird.

**4. Commit-Trailer**
- Der Auftrag nannte „Claude Opus 5.5“. Verwendet ist „Claude Sonnet 5.6“ nach der Attributionsvorgabe der Sitzung (wie in 14-17 bis 14-19). Die beiden noch nicht gepushten Commits wurden dafür einmal neu geschrieben.

## Known Stubs

Keine.

## Threat Flags

Keine.

## Für MORNING-CHECKS

- Engine-Ausnahme (in 14-22 übernehmen): Gast-Import mit Anhang in Playwright-WebKit übersprungen. In echtem Safari manuell prüfen (Server-Export im Gast-Board per „Ersetzen“ einspielen).
- Auffälligkeit, nicht geändert: Scheitert beim Import im Gast-Modus das Speichern, erscheint „Die Datei konnte nicht gelesen werden“ (`src/app/data-settings.js`, Fehlerzweig von `replaceAll`), obwohl die Datei lesbar war.
- Safari fokussiert Knöpfe beim Mausklick nicht. Die Aussage „Fokus bleibt auf dem Knopf“ gilt dort nur bei Tastaturbedienung.
- Nicht in Firefox und WebKit gelaufen: `mode`, `sync*`, `dialog-small`, `data-a11y`, `hardening-ui`, `contract` (nicht Teil des Plans).
- Die volle Server-Suite in Edge lief in diesem Plan nicht; `two-users.spec.js` sollte im nächsten vollen Lauf enthalten sein.
- Commit-Trailer weicht vom Auftrag ab (Abweichung 4).

## Self-Check: PASSED

- `test/e2e-server/two-users.spec.js` vorhanden, Commits `5358324` und `39ad07b` im Log.
