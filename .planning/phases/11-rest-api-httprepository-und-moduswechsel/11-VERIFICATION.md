---
phase: 11-rest-api-httprepository-und-moduswechsel
verified: 2026-12-29T00:00:00Z
status: human_needed
score: 6/6 must-haves verified (1 per Override)
overrides_applied: 1
overrides:
  - must_have: "Läuft die Sitzung ab, landet der Nutzer mit Hinweis auf dem Login und danach wieder auf der vorigen Seite; der Inhalt eines offenen Dialogs geht dabei nicht verloren"
    reason: "Entwurfserhalt bewusst nur für Task- und Kontakt-Dialog (11-CONTEXT.md); Spalten- und Labels-Dialog haben nur kurze Eingaben (Name, WIP-Limit, Farbe), deren Verlust bei 401 akzeptiert ist. Im autonomen Lauf nach Nutzerregel (empfohlene Option) übernommen, Bestätigung in MORNING-CHECKS.md offen."
    accepted_by: "autonomer Lauf (Nutzerregel: empfohlene Option), Bestätigung durch Enver Shala ausstehend"
    accepted_at: "2026-12-29T12:00:00Z"
human_verification:
  - test: "Zwei echte Browser mit zwei Konten: anlegen, bearbeiten, verschieben (Maus, Touch, Tastatur), löschen, Bild hochladen, jeweils neu laden."
    expected: "Das Server-Board fühlt sich wie das lokale an; keine spürbaren Hänger, kein Fokusverlust, keine Speicher-Meldungen."
    why_human: "Bediengefühl und Latenz lassen sich per grep und E2E nicht bewerten."
  - test: "NVDA und VoiceOver: Verschiebe-Konflikt, 'bereits gelöscht', Undo, Login-Hinweis nach Sitzungsablauf, 'Entwurf wiederhergestellt', jeweils mit und ohne offenen Dialog."
    expected: "Jede Meldung wird genau einmal angesagt."
    why_human: "Screenreader-Ansagen sind nicht automatisiert prüfbar."
  - test: "Echten Netzabbruch erzeugen (WLAN aus, Server stoppen) beim Speichern, Verschieben, Bild-Upload und Seitenstart; danach erneut speichern."
    expected: "Verständliche Meldung, Eingaben bleiben, kein Rückfall auf lokale Daten, kein Duplikat."
    why_human: "Reale Timeouts und Verbindungsabbrüche verhalten sich anders als abgefangene Requests."
  - test: "Task löschen und vor Ablauf des Toasts die Seite wechseln (DELETE mit keepalive), auch in Firefox und Safari."
    expected: "Der Task ist danach beim zweiten Nutzer weg."
    why_human: "Automatisiert nur in Edge geprüft; die übrigen Browser folgen in Phase 14."
---

# Phase 11: REST-API, HttpRepository und Moduswechsel – Verifikationsbericht

**Phasenziel:** Angemeldete Nutzer arbeiten im Browser auf dem gemeinsamen Server-Board, das sich wie das lokale Board anfühlt, während der Gast ausschließlich lokal arbeitet.
**Geprüft:** 2026-12-29 (HEAD fd4bb31)
**Status:** human_needed
**Re-Verifikation:** Nein, erste Prüfung

## Zielerreichung

### Beobachtbare Wahrheiten (Success Criteria aus ROADMAP.md)

| # | Wahrheit | Status | Beleg |
|---|----------|--------|-------|
| 1 | Gemeinsames Board (Tasks, Spalten, Labels, Kontakte) anlegen, bearbeiten, löschen; Contract-Suite über HTTP grün | VERIFIED | `server/routes/entities.mjs` führt je Request `Repository` über `PgEngine` aus; `src/data/http-repository.js` bildet die Oberfläche ab; alle Seiten öffnen über `openPageRepository`. Eigener Lauf der Server-Tests: 390/390, 0 übersprungen (inkl. Contract über HTTP). `shared-board.spec.js` deckt zwei Nutzer ab. |
| 2 | Verschieben per Drag und Tastatur; Position serverseitig atomar; Konflikt: Rollback und Ansage | VERIFIED | `move.js` sendet `version: getVersion(taskId)`, serialisiert über `task-queue.js`; `handleFailure` lädt neu, meldet `move.error.conflict` über `notify` und setzt den Fokus. Server: `repo.moveTask` unter dem Schreib-Lock. `move-conflict.spec.js` (Tastatur, Drag, schnelle Folgen). |
| 3 | Löschen mit Undo inkl. Anhänge und Zuweisungen; fremd gelöscht: klare Meldung | VERIFIED | `deleteWithUndo`/`restoreWithUndo` (Undo-Eintrag in derselben Tx, Token einmalig), `purgeUndo` in `server/main.mjs` eingehängt. In der UI wird das Task-Löschen bis zum Toast-Ende zurückgehalten (`delete-queue.js`), Kontakte nutzen `restoreDeleted`. Im Servermodus wird NOT_FOUND nicht verschluckt. `undo.db.test.mjs` und Zwei-Nutzer-E2E. Einschränkung siehe Warnung W1. |
| 4 | Bild-Upload: nur echte Bilder bis zum Limit, nur für Angemeldete, beim Löschen entfernt | VERIFIED | `routes/attachments.mjs`: Body-Limit vor dem Einlesen, `magicMatches`, Anzahlprüfung in der Tx, Auslieferung hinter Sitzung mit `nosniff`, `sandbox`, `no-store`. Tests grün. Hinweis: Undo-Kopien der Bytes bleiben bis 24 h in `undo_blobs` (bewusste Entscheidung, in MORNING-CHECKS). |
| 5 | Gast ruft nie `/api` auf, Konto berührt nie IndexedDB, Wechsel ändert nichts, kein Rückfall | VERIFIED | `open-for-account.js` entscheidet allein am Konto-Objekt, ohne `catch`-Rückfall; `createAuthGateway` prüft den Server nur bei Server-Marker oder ohne Marker auf login/signup/settings; lokale Konto-Registry wird erst bei Bedarf geöffnet; `#daten` wird im Servermodus nicht verdrahtet. `mode.spec.js`, `mode-call-sites.test.mjs`. |
| 6 | Sitzungsablauf: Login mit Hinweis, Rückkehr (nur same-origin), Inhalt eines offenen Dialogs bleibt | PASSED (override) | Hinweis, `safeNext`, Entwurf für Task- und Kontakt-Dialog vorhanden und per `session-expiry.spec.js` belegt. Spalten- und Labels-Dialog (`src/board/columns.js`, `labels-dialog.js`) melden keinen Entwurfs-Provider an; ihre Eingaben gehen bei 401 verloren. Das entspricht 11-CONTEXT.md, aber nicht dem Wortlaut der Roadmap. |

**Ergebnis:** 6/6 (5 verifiziert, 1 per Override, siehe Abschnitt "Akzeptierte Abweichung").

**Vorschlag für einen Override zu SC6**, falls die Einschränkung gewollt ist (in die Frontmatter):

```yaml
overrides:
  - must_have: "Läuft die Sitzung ab, landet der Nutzer mit Hinweis auf dem Login und danach wieder auf der vorigen Seite; der Inhalt eines offenen Dialogs geht dabei nicht verloren"
    reason: "Entwurfserhalt bewusst nur für Task- und Kontakt-Dialog (11-CONTEXT.md); Spalten- und Labels-Dialog haben nur kurze Eingaben"
    accepted_by: "{Name}"
    accepted_at: "{ISO-Zeitstempel}"
```

### Artefakte und Verdrahtung

- `gsd-sdk query verify.artifacts`: für alle 14 Pläne bestanden.
- `gsd-sdk query verify.key-links`: etliche Fehlmeldungen. Ursache sind doppelt maskierte Muster ("Invalid regex pattern"), Quellenangaben, die keine Datei sind, und abweichende Schreibweisen (z. B. `onUnauthenticated: () => expireSession()`). Die zentralen Verbindungen wurden im Code nachgelesen (Routen -> Repository/PgEngine/Undo, HttpRepository -> http-client -> wire, Seiten -> page-repo -> open-for-account, Dialoge -> Entwurfs-Provider -> takeDraft) und sind vorhanden.
- Datenfluss: Server-Daten kommen aus echten SQL-Abfragen über `PgEngine`; keine statischen Ersatzantworten gefunden.

### Verhaltens-Stichproben

| Prüfung | Ergebnis | Herkunft |
|---|---|---|
| `node tools/run-server-tests.mjs --full` | 390/390, 0 übersprungen | selbst ausgeführt |
| 6 gezielte Unit-Dateien (HttpRepository, Weiche, Sitzungsablauf, Aufrufstellen, createOnce, wire) | 72/72 | selbst ausgeführt |
| `node tools/check-deps.mjs` | ok | selbst ausgeführt |
| `npm run test:unit` | 641/641 | Orchestrator |
| `npm run test:e2e:server` | 87/87 | Orchestrator |
| Volle lokale E2E-Suite | 592/592 vor den Review-Fixes; erneuter Lauf nach allen Fixes läuft | Orchestrator, **Ergebnis nachzutragen** |

Playwright wurde nicht selbst gestartet (Vorgabe). Scheitert der laufende lokale E2E-Lauf, ist dieser Bericht neu zu bewerten.

Probes: keine für diese Phase deklariert.

### Anforderungen

Die IDs aller PLAN-Frontmatter ergeben zusammen genau SYNC-01, SYNC-03, SYNC-07, SYNC-08, SYNC-09, AUTH-14. Das entspricht der Zuordnung zu Phase 11 in REQUIREMENTS.md; keine verwaisten IDs. SYNC-02 und SYNC-04 bis SYNC-06 gehören zu Phase 12.

| Anforderung | Pläne | Status | Beleg |
|---|---|---|---|
| SYNC-01 | 01, 06, 08, 09, 11, 13 | SATISFIED | Wahrheit 1 |
| SYNC-03 | 03, 04, 06, 08, 14 | SATISFIED | Wahrheit 2 |
| SYNC-07 | 02 bis 08, 13 | SATISFIED | Wahrheit 3 |
| SYNC-08 | 01, 05, 07, 08, 13 | SATISFIED | Wahrheit 4 |
| SYNC-09 | 09, 10, 11, 14 | SATISFIED | Wahrheit 5 |
| AUTH-14 | 03, 09, 10, 12, 14 | SATISFIED (override) | Wahrheit 6, Umfang per Override auf Task- und Kontakt-Dialog eingeschränkt |

REQUIREMENTS.md führt alle sechs noch als "Pending"; nach der Abnahme nachziehen.

### Anti-Patterns und Warnungen

Keine `TBD`, `FIXME`, `XXX`, `TODO` oder `HACK` in den Phasendateien (`src`, `server`, `tools`, `scripts`, `test`, `styles`, HTML). Keine Blocker.

| Nr. | Stelle | Befund | Schwere |
|---|---|---|---|
| W1 | `src/task/archive.js` | Der Rückgängig-Toast beim Löschen im offenen Archiv-Dialog liegt außerhalb des modalen Dialogs und ist nicht bedienbar (Altbestand, in MORNING-CHECKS; nicht im Browser nachgeprüft). | Warnung |
| W2 | `src/data/create-once.js`, `src/task/dialog.js` | Review IN-11: Nach Timeout und fremdem Löschen kann die Wiederholung die gelöschte Aufgabe still neu anlegen (Randfall). | Warnung |
| I1 | `src/data/http-repository.js` | `attachments.list()` ohne `taskId` ergibt im Servermodus 422 (lokal: alle). Derzeit ruft niemand so auf. | Info |
| I2 | 11-REVIEW.md | IN-01 bis IN-06 und IN-08 weiter offen (u. a. Anzahlgrenze beim Undo, 500er ohne Protokoll, Entwurf fremder Konten im Tab, mögliches Kontakt-Duplikat). | Info |

Keine dieser Lücken ist in späteren Phasen ausdrücklich eingeplant; sie gelten nicht als "deferred".

## Menschliche Prüfung erforderlich

Siehe Frontmatter `human_verification` (5 Punkte). Die ausführlichen Einzelpunkte und zu bestätigenden Entscheidungen stehen bereits in `.planning/MORNING-CHECKS.md`, Abschnitt "Phase 11".

## Zusammenfassung

Das gemeinsame Server-Board, die Moduswahl, Verschieben mit Versionsprüfung, Undo und Anhänge sind im Code vorhanden, verdrahtet und durch Tests belegt. Es wurde kein Blocker gefunden. Offen sind die Entscheidung zum Umfang des Entwurfserhalts (SC6/AUTH-14), die manuellen Prüfungen und das Ergebnis des noch laufenden lokalen E2E-Laufs.

---

_Geprüft: 2026-12-29_
_Verifier: Claude (gsd-verifier)_

## Nachtrag Orchestrator (Testlauf nach allen Review-Fixes)

- Volle lokale E2E-Suite (Edge, `npm run test:e2e`) nach allen Fix-Commits bis 6df1006: **592/592 grün** (16,7 min).
- `npm run test:perf`: 1/1 grün (INP move P30 56 ms). Ein vorheriger Lauf unter Parallel-Last schlug fehl (Umgebungsprobe 4/12 ≥ 200 ms), siehe MORNING-CHECKS.
- `npm run test:e2e:server`: 87/87 grün; `test:unit` 641/641; `test:server:full` 390/390.
- Bewertung unverändert: human_needed (5/6, SC6 wartet auf Entscheidung). Punkte persistiert in 11-HUMAN-UAT.md.

## Akzeptierte Abweichung (Override SC6 / AUTH-14)

- **Entscheidung:** Einschränkung angenommen. Bei Sitzungsablauf sichern nur der Task- und der Kontakt-Dialog ihren Entwurf (sessionStorage, Wiederherstellung nach Login samt Ansage). Im Spalten-Dialog (Name, WIP-Limit) und im Labels-Dialog (Name, Farbe) gehen Eingaben bei einer 401 verloren.
- **Begründung:** Entspricht 11-CONTEXT.md; die betroffenen Dialoge haben nur kurze, schnell neu eingegebene Felder.
- **Zustandekommen:** Im autonomen Lauf gemäß Nutzerregel die vom Verifier empfohlene Option übernommen (2026-12-29). Als "Entscheidung bestätigen" in `.planning/MORNING-CHECKS.md` (Phase 11) eingetragen; wird sie verworfen, ist SC6 wieder offen und für Spalten-/Labels-Dialog ein Entwurfs-Provider nachzurüsten.
- **Wirkung:** Score 6/6 (1 Override). Status bleibt `human_needed`, weil die übrigen vier manuellen Prüfungen (Bediengefühl, Screenreader, echter Netzabbruch, keepalive in Firefox/Safari) offen sind.
