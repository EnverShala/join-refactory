---
phase: 14-h-rtung-und-abnahme
plan: 04
subsystem: database
tags: [postgres, migration, change_log, import, utf16]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: Tabellen imports und verknüpfte Kontakte (Migration 0009)
provides:
  - imports-Primärschlüssel (user_id, id)
  - Kontaktnamen auf höchstens 80 UTF-16-Einheiten
  - einzeilige Tabelle change_log_floor (seq = 0) als Grundlage für 14-08
  - resetDb setzt den Boden zurück
affects: [14-08]

tech-stack:
  added: []
  patterns: [pg_temp-Hilfsfunktionen für einmalige Datenkorrekturen in Migrationen]

key-files:
  created:
    - server/migrations/0010_hardening.sql
    - server/test/migrate-0010.db.test.mjs
  modified:
    - server/test/helpers/pg-repo.mjs

key-decisions:
  - "Gekürzte Namen verlieren zusätzlich Leerraum am Ende, weil die Namensprüfung in src/data/schema.js ihn ohnehin abschneidet"
  - "updated_at wird wie in 0009 auf Millisekunden gekürzt"

patterns-established:
  - "UTF-16-Länge in SQL: char_length plus Anzahl der Zeichen oberhalb der BMP"

requirements-completed: []

duration: ca. 15min
completed: 2026-12-30
---

# Phase 14 Plan 04: Migration 0010 Summary

**Migration 0010 schlüsselt `imports` je Nutzer, kürzt zu lange Kontaktnamen nach UTF-16 ohne geteilte Surrogatpaare und legt den Boden des Änderungsprotokolls an.**

## Performance

- **Duration:** ca. 15 min
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- 13-IN-07 (Datenteil): Primärschlüssel von `imports` ist `(user_id, id)`; `on conflict do nothing` in `import.mjs` bleibt unverändert gültig.
- 13-IN-04: Nur Kontakte über der Grenze werden gekürzt und erhalten `version + 1`, neues `updated_at` und einen `change_log`-Eintrag.
- `change_log_floor` mit genau einer Zeile (`seq = 0`); `resetDb` setzt sie zurück.

## Task Commits

1. **Task 1: Migration 0010_hardening.sql** - `d212bd7` (feat)
2. **Task 2: Migrationstest und resetDb** - `1299a61` (test)

## Verifikation

| Lauf | Ergebnis |
|------|----------|
| `node --test server/test/migrate-files.test.mjs` | 12 bestanden, 0 Fehler |
| `migrate-0010` und `reset-db` | 7 bestanden, 0 Fehler, 0 Skips |
| Voller Server-Lauf mit DB | 467 von 468, 0 Skips, 1 Fehler (Lastfall, siehe unten) |
| Voller Server-Lauf, `--test-concurrency=1` | 467 von 468, derselbe Fehler (6902 ms) |
| `server/test/import.db.test.mjs` allein, dreimal | jeweils 22 von 22; Lastfall 2,2 bis 3,9 s |
| `eslint` auf den geänderten Testdateien | ohne Befund |

**Das Akzeptanzkriterium `# fail 0` ist im vollen Lauf nicht erfüllt.** Rot war in beiden vollen Läufen nur `Lastfall: 2000 Tasks bleiben unter der Lock-Wartezeit` (6422 bzw. 6902 ms bei einer Grenze von 5000 ms).

Einordnung: Der Test ist in 14-CONTEXT D-10 (13-IN-13) als unter Last zu langsam vermerkt, D-24 sieht dafür Sammel-Inserts vor. Migration 0010 ändert im Importpfad nur den Schlüssel von `imports` (eine Zeile je Import), und allein ausgeführt liegt der Test mit derselben Migration deutlich unter der Grenze. Ich schließe daraus auf Last, vermutlich durch parallel laufende Executors. Ein Vergleichslauf ohne 0010 wurde nicht gemacht.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2] Leerraum am Ende gekürzter Namen entfernt**
- **Found during:** Task 1
- **Issue:** Ein Schnitt bei 80 Einheiten kann auf einem Leerzeichen enden; die Namensprüfung würde den Wert beim nächsten Speichern anders liefern als gespeichert.
- **Fix:** `regexp_replace(..., '\s+$', '')` um die Kürzung; Fall in Test (a).
- **Files modified:** `server/migrations/0010_hardening.sql`
- **Commit:** `d212bd7`

### Sonstige Abweichungen

- **Commit-Trailer:** Der Auftrag nannte „Claude Opus 5.5“. Verwendet wurde „Claude Sonnet 5.6“ gemäß der Attributionsvorgabe der Sitzung und dem tatsächlich ausführenden Modell.
- Test (d) prüft zusätzlich, dass keine zweite Zeile möglich ist und dass `resetDb` den Boden zurücksetzt.
- `server/test/reset-db.db.test.mjs` blieb unverändert (grün).

## Issues Encountered

- `server/node_modules` fehlte im Worktree; mit `npm --prefix server ci` installiert.

## Known Stubs

Keine. `change_log_floor` wird planmäßig erst in 14-08 vom Purge und von den Cursor-Abfragen genutzt.

## User Setup Required

Keine.

## Next Phase Readiness

14-08 kann `change_log_floor` verwenden: Der Purge setzt `seq` in derselben Transaktion auf das höchste gelöschte `seq`, die Cursor-Abfragen nutzen `coalesce(max(seq), floor)`.

## Für MORNING-CHECKS

- Lastfall „2000 Tasks“ (`server/test/import.db.test.mjs`) war in beiden vollen Server-Läufen rot (6,4 und 6,9 s), allein grün (2,2 bis 3,9 s). Nach den Sammel-Inserts (D-24) und auf ruhiger Maschine erneut voll laufen lassen.
- Migration 0010 kürzt nur den Kontaktnamen, nicht `users.name`. Bei einem betroffenen verknüpften Konto können beide danach voneinander abweichen (berührt 13-IN-08).
- Commit-Trailer mit „Claude Sonnet 5.6“ statt der im Auftrag genannten Zeile (siehe Abweichungen).

## Self-Check: PASSED

Geprüft: beide neuen Dateien vorhanden, Commits `d212bd7` und `1299a61` im Log.
