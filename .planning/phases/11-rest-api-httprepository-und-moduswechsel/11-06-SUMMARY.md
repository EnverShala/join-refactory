---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 06
subsystem: api
tags: [rest, hono, pg-engine, undo, snapshot, meta-allowlist]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: Fehler-Wire-Format (11-01), inTx-Hook und Undo-Speicher (11-02)
provides:
  - REST-Routen für tasks, columns, labels, contacts inklusive Move, Seed, Erledigt-Spalte, Meta, Snapshot und Undo
  - createApp-Parameter verifyImage und metaKeys (in app.deps)
  - Testhelfer makeApiApp, loginAs, apiFetch
affects: [11-07, 11-08]

tech-stack:
  added: []
  patterns:
    - "Repository je Request (makeRequestRepo), Ereignisse aus 'change' bilden den Envelope { data, events }"
    - "Undo-Eintrag nur über eine eigene Repository-Instanz, die ausschließlich löscht"

key-files:
  created:
    - server/routes/entities.mjs
    - server/test/helpers/api.mjs
    - server/test/entities.db.test.mjs
    - server/test/undo.db.test.mjs
  modified:
    - server/app.mjs
    - server/test/app.test.mjs

key-decisions:
  - "bodyLimit nur auf '/api/X/*' registriert: Hono trifft damit auch den Basispfad, eine doppelte Prüfung entfällt"
  - "PUT /api/meta/:key ohne Feld value wird mit 422 (value required) abgelehnt, statt still null zu speichern"
  - "Die undoId wird beim Restore nicht verbraucht (Planvorgabe)"

patterns-established:
  - "Routen prüfen nur die Form, Fachvalidierung und Versionen bleiben im Repository"

requirements-completed: []
completed: 2026-12-29
---

# Phase 11 Plan 06: REST-Schicht über dem Repository Summary

**REST-Routen für alle Entitäten mit Envelope `{ data, events }`, Snapshot mit change_log-Cursor, Meta-Allowlist und nutzergebundenem Undo per `undoId`, alle hinter Default-deny.**

## Accomplishments

- Lesen liefert nackte Ressourcen, Schreiben die Repository-Ereignisse inklusive Kaskaden.
- Löschen legt den Undo-Eintrag in derselben Transaktion an; Restore stellt Tasks samt Anhängen (byte-identisch), Zuweisungen und Spaltenzuordnung wieder her.
- Sicherheitsheader überschreiben von Routen gesetzte Header nicht mehr; Entitäten-Bodies sind auf 256 KB begrenzt (413 `QUOTA`).

## Task Commits

1. **Task 1: createApp-Parameter, Header-Fix, Body-Limit, Testhelfer** - `f91add0` (feat)
2. **Task 2: Entitäten- und Sonderrouten** - `1d586d9` (test, RED), `d275f7c` (feat, GREEN)
3. **Task 3: Undo über HTTP** - `eab8e33` (test)

## Verifikation

- `npm run test:server:full`: 322 bestanden, 0 fehlgeschlagen, 0 übersprungen (davon 19 Tests in `entities.db.test.mjs`, 8 in `undo.db.test.mjs`).
- `npm run lint`: ohne Befund.
- `test:unit` und E2E nicht ausgeführt: keine Änderung unter `src/` oder an den Seiten.

## Deviations from Plan

- Die Body-Limits sind nur auf den `/*`-Pfaden registriert (deckt den Basispfad mit ab, per Probe und Test belegt).
- `PUT /api/meta/:key` verlangt das Feld `value` (Rule 2, fehlende Eingabeprüfung). Datei: `server/routes/entities.mjs`, Commit `d275f7c`.
- Task 3 brauchte keine Korrektur an Routen oder Undo-Speicher.

## TDD Gate Compliance

Task 2 hat getrennte RED- und GREEN-Commits. Task 3 ist ein reiner Test-Commit: Die Implementierung entstand laut Plan bereits in Task 2, die Tests liefen daher sofort grün. Task 1 ist im Plan nicht als TDD markiert.

## Hinweise für die Folgepläne

- **11-08 (HttpRepository):** Auch `DELETE` ohne Body braucht `content-type: application/json`, sonst 415 (CSRF).
- **11-07 (Anhänge):** `deleteWithUndo` und `restoreWithUndo` behandeln `entity: 'attachments'` bereits (Antwort ohne Bytes). `/api/attachments` hat noch kein eigenes Body-Limit.
- Eine `undoId` bleibt 24 h gültig. Wird ein wiederhergestellter Datensatz erneut gelöscht, lässt sich mit der alten `undoId` der ältere Stand zurückholen (nur durch denselben Nutzer). Soll ein Eintrag nur einmal gelten, muss die Route ihn löschen.
- `DELETE` mit nicht numerischer `version` ergibt 409 (nichts wird gelöscht), ohne `version` wird ohne Versionsprüfung gelöscht (Repository-Semantik).

## Commit-Trailer

Die Commits tragen laut Auftrag `Co-Authored-By: Claude Opus 5.5`. Ausgeführt wurde der Plan von Claude Sonnet 5.6, das auch die Umgebungsvorgabe nennt. Die Commits sind nicht gepusht und lassen sich bei Bedarf anpassen.

## Known Stubs

Keine.

## Threat Flags

Keine neue Angriffsfläche außerhalb des `<threat_model>` im Plan.

## Self-Check: PASSED

- Dateien vorhanden: `server/routes/entities.mjs`, `server/test/helpers/api.mjs`, `server/test/entities.db.test.mjs`, `server/test/undo.db.test.mjs`
- Commits vorhanden: `f91add0`, `1d586d9`, `d275f7c`, `eab8e33`
