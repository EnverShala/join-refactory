---
phase: 14-h-rtung-und-abnahme
fixed_at: 2026-12-30T13:00:00Z
review_path: .planning/phases/14-h-rtung-und-abnahme/14-REVIEW.md
iteration: 1
findings_in_scope: 3
fixed: 3
skipped: 0
status: all_fixed
---

# Phase 14: Bericht zu den Code-Review-Fixes

**Behoben am:** 2026-12-30T13:00:00Z
**Quelle:** .planning/phases/14-h-rtung-und-abnahme/14-REVIEW.md
**Iteration:** 1

**Zusammenfassung:**
- Befunde im Umfang (critical_warning): 3
- Behoben: 3
- Übersprungen: 0
- Info-Befunde IN-01 bis IN-05 liegen außerhalb des Umfangs und sind nicht bearbeitet.

Verifikation nach allen Fixes: `npm run test:server` mit 487/487 grün, `npm run lint` grün, `node --test test/unit/budget.test.mjs` mit 15/15 grün. Gezielter Playwright-Lauf (edge, 1 Worker) für den geänderten E2E-Test. Ports 4173 bis 4175 sind wieder frei.

## Behobene Befunde

### WR-01: Unnötiger Feed-Reset bei Lücken in `change_log.seq`, Kommentar in `purge.mjs` stimmt nicht

**Geänderte Dateien:** `server/routes/changes.mjs`, `server/db/purge.mjs`, `server/test/changes.db.test.mjs`
**Commit:** 90ae55e
**Umgesetzter Fix:** `readFeed` liest jetzt neben dem Cursor den Boden aus `change_log_floor`. Ein Reset kommt nur noch bei `since > cursor || since < floor`, nicht mehr bei `since < min(seq) - 1`. Den Kommentar in `purge.mjs` habe ich korrigiert: Oberhalb des Bodens können durch Rollbacks Lücken entstehen, der Boden bleibt trotzdem genau. Der Test zu „vor dem ältesten Eintrag“ setzt jetzt wie ein echter Aufräumlauf auch den Boden. Ein neuer Test erzeugt per zurückgerollter Tx Lücken direkt über dem Boden, sowohl in einer frischen DB als auch nach dem Aufräumen. Er prüft, dass ein Cursor auf dem Boden keinen Reset bekommt und ein Cursor darunter schon.
**Hinweis:** Das ist eine Änderung der Logik, deshalb bitte kurz gegenlesen. Begründung: Gelöscht wird nur `seq <= floor` (purge.mjs), also fehlt einem Client mit `since >= floor` nichts.

### WR-02: Migration 0010 kürzt verknüpfte Kontakte, ohne `users.name` mitzuziehen

**Geänderte Dateien:** `server/migrations/0011_account_name_sync.sql` (neu), `server/test/migrate-0010.db.test.mjs`
**Commit:** 88c40d5
**Umgesetzter Fix:** Eine neue Migration 0011 übernimmt bei verknüpften Konten den Kontaktnamen in `users.name`, wenn beide sich unterscheiden (`u.contact_id = c.id and u.name <> c.name`). Zusätzlich gilt `char_length(c.name) between 1 and 60`, damit der Check auf `users.name` nie verletzt wird.
**Entscheidung:** Ich habe eine neue Migration geschrieben, statt `0010_hardening.sql` zu ändern, wie es der Review vorschlägt. Der Runner speichert die Prüfsumme jeder angewendeten Migration (`server/db/migrate.mjs`) und bricht bei Abweichung mit einem Drift-Fehler ab. Lokale Dev- und Test-Datenbanken, auf denen 0010 schon gelaufen ist, würden sonst nicht mehr starten. Das Ergebnis ist dasselbe, weil 0011 im selben Runner-Lauf direkt nach 0010 läuft. Ich habe die Variante „Nachziehen“ gewählt und nicht die Variante „verknüpfte Kontakte von der Kürzung ausnehmen“, weil Letztere 0010 ändern müsste. Außerdem darf ein Kontaktname mit mehr als 80 UTF-16-Einheiten nach LIMITS.contactName gar nicht existieren.
**Test:** Fall (f) in `migrate-0010.db.test.mjs`: Konto mit 45 Emoji, Kontakt verknüpft. Danach sind Kontakt und Konto auf 40 Emoji gekürzt. Ein verknüpftes Konto mit kurzem Namen bleibt unverändert, ebenso ein Konto ohne Verknüpfung.

### WR-03: 13-IN-11 nur im Servermodus behoben, im lokalen Kontomodus bleibt die Kopfzeile veraltet

**Geänderte Dateien:** `src/app/contacts/controller.js`, `test/e2e/contacts.spec.js`
**Commit:** ff6e114
**Umgesetzter Fix:** Das von `gateway.renameCurrent()` zurückgegebene Konto wird übernommen: `account.name = renamed.name` und danach `accountchange`, genau wie im Servermodus. `shell.js` zeichnet Name und Avatar dann still neu. Für Gäste ändert sich nichts, weil die Kopfzeile dort immer „Gast“ zeigt.
**Test:** Der E2E-Test „Eigenes Konto …“ prüft jetzt schon vor dem Neuladen Name und Avatar-Initialen in der Kopfzeile. Gegenprobe: Ohne den Fix schlägt der Test fehl, mit dem Fix ist er grün (edge, 1 Worker).

---

_Behoben: 2026-12-30T13:00:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_

## Iteration 2 (Re-Review)

Das erneute Review (14-REVIEW.md, Iteration 2) bestätigt WR-01 bis WR-03 als korrekt behoben und findet keine neuen Kritisch- oder Warnungsbefunde (critical 0, warning 0, info 4). Im Fix-Umfang `critical_warning` ist damit nichts mehr offen; die `--auto`-Schleife endet nach Iteration 2 ohne weiteren Fixer-Lauf. Die Info-Befunde IN-01, IN-02, IN-04 und IN-05 bleiben dokumentiert (nicht im Fix-Umfang), IN-03 hat sich erledigt.
