---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 07
subsystem: auth
tags: [wire, errors, identity, account-deletion, budget]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: "13-03 (notify.js, Budgetstand), 13-04 (HttpRepository.importMerge)"
provides:
  - "Konfliktgründe 'linked' und 'duplicate' (CONTACT_LINKED, IMPORT_DUPLICATE) in beide Richtungen"
  - "selfContactId(repo, account) in src/app/self-contact.js"
  - "Account.contactId aus Signup-, Login- und me-Antworten"
  - "AUTH_CODES.INVALID_PASSWORD und ServerAuthGateway.deleteServerAccount(password)"
affects: [13-09, 13-11, 13-12, 13-13, 13-14]

tech-stack:
  added: []
  patterns:
    - "Eigene Wire-Codes für Konflikte werden über eine Tabelle Code -> reason abgebildet, vor dem Rückfall nach HTTP-Status"

key-files:
  created:
    - src/app/self-contact.js
    - test/unit/self-contact.test.mjs
  modified:
    - src/data/wire.js
    - src/data/errors.js
    - src/app/auth/gateway.js
    - src/app/auth/http-gateway.js
    - test/unit/wire.test.mjs
    - test/unit/http-gateway.test.mjs
    - test/unit/http-repository.test.mjs

key-decisions:
  - "errorToWire sendet für reason 'linked'/'duplicate' die eigenen Codes; reason bleibt zusätzlich im Body"
  - "Keine Budgetanhebung: statt dessen Kommentar in deleteServerAccount gekürzt, bis settings.html wieder passt"

patterns-established:
  - "Server-Modus: Identität nur aus account.contactId, nie aus meta.selfContactId"

requirements-completed: [ACC-01, ACC-02, ACC-04]

duration: 4min
completed: 2026-12-29
---

# Phase 13 Plan 07: Client-Verträge für Identität, Fehlercodes und Kontolöschung Summary

**CONTACT_LINKED und IMPORT_DUPLICATE kommen als eigene Konfliktgründe an, `selfContactId` liefert den eigenen Kontakt je Modus, und das Server-Gateway kann ein Konto mit Passwort löschen.**

## Performance

- **Duration:** ca. 4 min
- **Completed:** 2026-12-29
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- `wireToError` bildet `CONTACT_LINKED` auf `ConflictError(reason: 'linked')` und `IMPORT_DUPLICATE` auf `reason: 'duplicate'` ab; `errorToWire` liefert die Rückrichtung.
- `selfContactId(repo, account)` nutzt im Server-Modus ausschließlich `account.contactId`, sonst `meta.selfContactId`. Die Aufrufstellen stellt erst 13-12 um.
- Das Konto-Objekt trägt `contactId`; `deleteServerAccount(password)` sendet `POST /api/auth/delete-account` und räumt bei 204 die Sitzung auf. 403 `INVALID_PASSWORD` lässt die Sitzung stehen.

## Task Commits

1. **Task 1: Wire-Codes und selfContactId** - `ba41ad1` (test), `3efa3d8` (feat)
2. **Task 2: contactId, INVALID_PASSWORD, deleteServerAccount** - `4f941f1` (test), `c4a4ca8` (feat)

Beide Aufgaben testgetrieben (RED vor GREEN, kein Refactoring-Commit).

## Verification

- `node --test test/unit/*.test.mjs`: 755 Tests, 0 Fehler.
- `npm run lint`: ohne Befund.
- Keine E2E-Läufe (keine Oberfläche geändert).

## Budget (gemeinsamer Stand 13-03 + 13-07)

B gzip, CRLF-Checkout. `budget.test.mjs` wurde nicht geändert.

| Seite | gemessen | Grenze | Reserve |
|---|---|---|---|
| board.html | 139970 | 141312 | 1342 |
| contacts.html | 76050 | 77824 | 1774 |
| dashboard.html | 63768 | 65536 | 1768 |
| login.html | 63718 | 65536 | 1818 |
| signup.html | 66158 | 66560 | 402 |
| settings.html | 61430 | 61440 | 10 |
| index.html | 16956 | 17408 | 452 |

**Achtung für Folgepläne:** `settings.html` hat nur noch 10 B Reserve. Jede weitere statisch geladene Zeile (boot-page.js, gateway.js, http-gateway.js, Einstellungsmodule) braucht voraussichtlich eine Anhebung mit Messwert. Die Pläne 13-11 bis 13-14 sollten neuen Code lazy importieren.

## Decisions Made

Siehe `key-decisions` im Frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blockade] settings.html 30 B über dem Budget**
- **Found during:** Task 2
- **Issue:** Nach dem ersten Stand maß settings.html 61470 B bei 61440 B Grenze.
- **Fix:** Wie vom Plan vorgegeben zuerst den Zuwachs verkleinert (erklärenden JSDoc-Satz an `deleteServerAccount` gestrichen). Keine Anhebung.
- **Files modified:** src/app/auth/http-gateway.js
- **Commit:** `c4a4ca8`

**2. [Rule 3 - Typen] reason-Union in errors.js erweitert**
- **Found during:** Task 1
- **Issue:** Der JSDoc-Typ von `ConflictError` kannte `linked` und `duplicate` nicht.
- **Files modified:** src/data/errors.js
- **Commit:** `3efa3d8`

**3. [Ergänzung] Offene Prüfung aus 13-04 nachgezogen**
- **Found during:** Task 1
- **Issue:** 13-04 konnte `reason: 'duplicate'` für `importMerge` noch nicht prüfen.
- **Fix:** Test in `test/unit/http-repository.test.mjs` ergänzt.
- **Commit:** `3efa3d8`

## Known Stubs

Keine. `selfContactId` und `deleteServerAccount` haben planmäßig noch keine Aufrufer (13-12 bzw. 13-14); die Route `POST /api/auth/delete-account` liefert 13-09.

## Next Phase Readiness

- 13-09 muss `CONTACT_LINKED` (409) und `INVALID_PASSWORD` (403) genau so senden.
- 13-13 behandelt `reason: 'linked'` in der Oberfläche (kein Konfliktdialog).

## Self-Check: PASSED

- Neue Dateien vorhanden: `src/app/self-contact.js`, `test/unit/self-contact.test.mjs`.
- Commits vorhanden: `ba41ad1`, `3efa3d8`, `4f941f1`, `c4a4ca8`.
