---
phase: 12-sync-konflikte-und-fehler-ux
plan: 05
subsystem: data
tags: [conflict, session-expiry, draft, sessionStorage, unit-tests]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: createOnce, Sitzungsentwurf (session-expiry.js), Review-Befunde IN-05, IN-08, IN-11
provides:
  - "createOnce wirft ConflictError mit reason 'gone', wenn der Datensatz fremd gelöscht wurde"
  - "Draft.pendingId im Sitzungsentwurf"
  - "discardForeignDraft(accountId) nach der Passwort-Anmeldung"
affects: [12-07, 12-08]

tech-stack:
  added: []
  patterns: ["NOT_FOUND im exists-Zweig wird zu CONFLICT/gone übersetzt, ursprünglicher Fehler als cause"]

key-files:
  created: []
  modified:
    - src/data/create-once.js
    - src/data/errors.js
    - src/app/session-expiry.js
    - src/pages/login.js
    - test/unit/create-once.test.mjs
    - test/unit/session-expiry.test.mjs

key-decisions:
  - "gone gilt auch, wenn erst das Update (nach erfolgreichem get) NOT_FOUND liefert (Review IN-11)"
  - "Login-Budget nicht angehoben: mit LF-Zeilenenden eingehalten, Überschreitung nur im CRLF-Checkout"

requirements-completed: [SYNC-02]

duration: 3min
completed: 2026-12-29
---

# Phase 12 Plan 05: Daten- und Sitzungsbefunde aus Phase 11 Summary

**createOnce meldet fremd gelöschte Elemente als Konflikt `gone`, der Sitzungsentwurf trägt `pendingId`, und die Passwort-Anmeldung verwirft Entwürfe anderer Konten.**

## Performance

- **Duration:** ca. 3 min
- **Completed:** 2026-12-29
- **Tasks:** 2
- **Files modified:** 6

## Task Commits

1. **Task 1 (IN-11):** `e0c3c3a` (test, RED), `51eb4d0` (feat, GREEN)
2. **Task 2 (IN-08, IN-05):** `bdf94dc` (test, RED), `a98c78d` (feat, GREEN)

Die `pendingId`-Tests prüfen ein Verhalten, das `saveDraft` schon hatte (alle schlichten Felder werden mitgeschrieben). Dort änderte sich nur der Typ. Rot war die Testdatei wegen des fehlenden Exports `discardForeignDraft`.

## Ergebnis der Prüfungen

- `node --test test/unit/create-once.test.mjs test/unit/session-expiry.test.mjs`: 32 bestanden, 0 Fehler
- `npm run lint`, `npm run contrast`, `npm run deps`: grün
- `npm run test:unit`: 648 von 649 bestanden, 1 Fehler (Budget `login.html`, siehe unten)
- E2E und Server-Tests wurden wie vorgegeben nicht ausgeführt.

## Deviations from Plan

**1. [Rule 2 - fehlende Absicherung] NOT_FOUND auch beim Update abgefangen**
- Der Plan nennt nur `api.get`. Wird zwischen `get` und `update` gelöscht, wäre sonst weiter ein `NotFoundError` entstanden, den der Task-Dialog mit erneutem Anlegen beantwortet.
- Dateien: `src/data/create-once.js`, Commit `51eb4d0`

**2. [Rule 3] `src/data/errors.js` angepasst**
- `'gone'` im JSDoc-Typ der ConflictError-Gründe ergänzt, damit die Typprüfung den neuen Wert kennt. Die Datei stand nicht in `files_modified`.

**3. Commit-Trailer**
- Der Auftrag verlangte `Co-Authored-By: Claude Opus 5.5`. Die Attributionsvorgabe der Umgebung nennt `Claude Sonnet 5.6`, und dieses Modell hat die Arbeit ausgeführt. Alle Commits dieses Plans tragen deshalb Sonnet 5.6. Die bisherige Historie verwendet Opus 5.5.

## Offene Punkte

**Budget `login.html`**
- Im CRLF-Checkout des Worktrees: 58683 B gzip bei 58368 B Budget.
- Dieser Plan trägt 284 B bei. Rechnerisch lag der Basis-Commit dort schon bei 58399 B (31 B darüber).
- Mit LF-Zeilenenden (Form im Repository): 58221 B, das Budget ist eingehalten (147 B Reserve).
- Nach dem Merge der Welle erneut messen.

**Für die Dialog-Pläne 07 und 08**
- Nach `reason: 'gone'` darf erneutes Speichern nicht mit derselben `pendingId` still neu anlegen. `createOnce` schützt nur den laufenden Aufruf: Ein weiterer Aufruf mit derselben id legt den gelöschten Datensatz wieder an.
- Die Dialoge behandeln `gone` noch nicht eigens. Der Task-Dialog läuft bei `ConflictError` in seine bestehenden Konfliktzweige.
- `pendingId` muss in den Draft-Providern gesetzt und beim Wiederherstellen übernommen werden. IN-08 ist bisher nur im Datenteil umgesetzt.

## Known Stubs

Keine.

## Self-Check: PASSED

Alle geänderten Dateien sind vorhanden, die Commits `e0c3c3a`, `51eb4d0`, `bdf94dc` und `a98c78d` stehen in der Historie.
