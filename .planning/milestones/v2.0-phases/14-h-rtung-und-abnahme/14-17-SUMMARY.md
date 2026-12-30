---
phase: 14-h-rtung-und-abnahme
plan: 17
subsystem: api
tags: [undo, upload-limit, verknuepfte-kontakte, server-tests]

requires:
  - phase: 14-h-rtung-und-abnahme (14-05, 14-08)
    provides: ergänzte Konto-Kontakt-Tests und readSnapshot mit change_log_floor
provides:
  - Upload-Grenze gilt auch beim Undo-Restore (422 attachments/too_many, vollständiger Rollback)
  - Namensspiegelung ins Konto nur, wenn der Patch name enthält
  - Bestandsnachweis für 11-IN-02 und 11-IN-03
affects: [14-22 Dokumentation]

tech-stack:
  added: []
  patterns: ["Grenzen im inTx-Hook prüfen: nach dem Schreiben unter dem Schreib-Lock zählen, Wurf = Rollback"]

key-files:
  created: []
  modified:
    - server/routes/entities.mjs
    - server/test/undo.db.test.mjs
    - server/test/account-contact.db.test.mjs

key-decisions:
  - "Die E-Mail-Prüfung verknüpfter Kontakte (409 CONTACT_LINKED) läuft weiter bei jedem Patch; nur Spiegelung und 60-Zeichen-Grenze hängen an name"
  - "Die Anhänge werden nach dem Restore in derselben Tx gezählt (vorhandene plus wiederhergestellte), wie beim Upload"

requirements-completed: [ACC-07]

duration: 4min
completed: 2026-12-30
---

# Phase 14 Plan 17: Server-Befunde in entities.mjs Summary

**Der Undo-Restore hält jetzt `UPLOAD_MAX_PER_TASK` ein, und ein Patch ohne `name` lässt den Kontonamen eines verknüpften Kontakts unberührt.**

## Performance

- **Duration:** ca. 4 min
- **Started:** 2026-12-30T01:46:40Z
- **Completed:** 2026-12-30
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- 11-IN-01: `restoreWithUndo` zählt bei `tasks` und `attachments` und lehnt mit 422 `attachments/too_many` ab. Die Tx rollt zurück, der Undo-Eintrag bleibt unverbraucht.
- 13-IN-08: `syncLinkedAccount` spiegelt und prüft den Namen nur, wenn `Object.hasOwn(body, 'name')`.
- 11-IN-02 und 11-IN-03 sind durch vorhandene Tests in `server/test/entities.db.test.mjs` belegt.

## Task Commits

1. **Task 1: Upload-Limit im Restore und bedingte Namensspiegelung** - `84ce081` (fix)
2. **Task 2: Bestandsnachweis 11-IN-02 und 11-IN-03** - kein Commit, da die Tests schon vorhanden waren und nichts zu ändern war

## Bestandsnachweis (Task 2)

- „ohne contractRoutes: Move ohne ganzzahlige version 422, mit version 200“: Tasks und Spalten, `version` fehlend, `null`, `'1'`, `1.5`, Feldfehler `version/required`.
- „done-column setzt die Erledigt-Spalte“: `id` ungültig (`'kein-uuid'`, `''`, `5`, `{}`) und fehlend (`undefined`, ergibt den Body `{}`), Feldfehler `id/invalid`; zusätzlich Body `null` mit 422.

## Verifikation

- `node tools/run-server-tests.mjs --full` (unter der Sperre `srv`): 485 Tests, `fail 0`, `skipped 0`.
- Kein Playwright-Lauf (laut Plan).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Sicherheit] `syncLinkedAccount` wird nicht komplett übersprungen**
- **Found during:** Task 1
- **Issue:** Der Plan verlangt, `syncLinkedAccount` nur bei `name` im Patch aufzurufen. Die Funktion erzwingt aber auch, dass die E-Mail eines verknüpften Kontakts die Konto-E-Mail bleibt. Ein Patch nur mit `email` wäre sonst ohne 409 durchgegangen.
- **Fix:** Der Aufruf bleibt, ein Schalter `renames` steuert nur Spiegelung und Längenprüfung.
- **Files modified:** `server/routes/entities.mjs`
- **Commit:** `84ce081`

**2. Commit-Trailer**
- Der Auftrag nennt `Claude Opus 5.5`. Die Commits dieses Plans stammen von Claude Sonnet 5.6 und tragen entsprechend der Attributionsvorgabe der Sitzung `Co-Authored-By: Claude Sonnet 5.6`.

`server/test/entities.db.test.mjs` steht in `files_modified`, blieb aber unverändert (siehe Task 2).

## Issues Encountered

- `server/node_modules` fehlte im Worktree, installiert mit `npm --prefix server ci`.

## Known Stubs

Keine.

## Für MORNING-CHECKS

- Entscheidung 14-17: Die E-Mail-Sperre verknüpfter Kontakte gilt weiter für jeden Patch (Abweichung vom Wortlaut des Plans, siehe oben).
- Wurde `UPLOAD_MAX_PER_TASK` nachträglich gesenkt, lässt sich eine gelöschte Aufgabe mit mehr Anhängen nicht mehr wiederherstellen (422). Das folgt dem Plan.
- Nicht geprüft: welche Meldung die Oberfläche zeigt, wenn ein Undo mit `too_many` scheitert.
- Die Kontakt-Oberfläche schickt `name` bei jedem Speichern mit. Die 60-Zeichen-Grenze greift dort also weiterhin, sobald Kontakt- und Kontoname abweichen; ohne `name` im Patch (z. B. andere API-Clients) greift sie nicht.

## Next Phase Readiness

Keine Blocker.

## Self-Check: PASSED
