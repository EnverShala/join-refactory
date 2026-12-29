---
phase: 12-sync-konflikte-und-fehler-ux
verified: 2026-12-29T13:45:07Z
status: human_needed
score: 5/5 must-haves verified
overrides_applied: 0
human_verification:
  - test: "NVDA + Firefox und VoiceOver + Safari: zwei Sitzungen, in A ändern, in B die Ansagen zählen (Sammelansage, Konflikt-Hinweis, Banner, 'Verbindung wiederhergestellt'), mit und ohne offenen Dialog"
    expected: "Jede Meldung wird genau einmal angesagt. Liest der Konflikt-Hinweis doppelt (role=alert plus Fokuswechsel), gilt der Rückfall der UI-SPEC: role=alert entfernen und den Titel per aria-describedby mit dem Text verbinden (src/ui/notify.js)"
    why_human: "Screenreader-Verhalten ist nicht automatisierbar; die Tests prüfen nur Text und Rolle in den Live-Regionen"
  - test: "Konflikt in Aufgaben-, Kontakt-, Labels- und Spalten-Dialog (umbenennen, löschen, WIP) nur per Tastatur lösen; Sync-Popover bedienen und mit Esc schließen; 'Rückgängig' im Archiv-Dialog auslösen"
    expected: "Alles erreichbar, Fokus sichtbar und nicht verdeckt, Eingaben bleiben bis zur bewussten Wahl"
    why_human: "Bediengefühl und Fokusreihenfolge; der WIP-Konflikt hat zudem keinen eigenen Test"
  - test: "Sichtprüfung von Hervorhebung (auch auf ausgewählter Kontaktzeile), Banner, Statuszeile, sticky Konflikt-Hinweis und Toast im Dialog in Hell, Dunkel, Forced Colors, reduced motion, 320 px und 200 % Zoom"
    expected: "Dezent, erkennbar, nichts verdeckt oder abgeschnitten"
    why_human: "Optische Beurteilung"
  - test: "Zwei echte Browser parallel: in B ziehen (Maus und Touch), tippen und Dialoge offen halten, während A ändert; Tab in den Hintergrund legen und zurückkehren"
    expected: "Nichts springt, kein Fokusverlust; Änderungen erscheinen danach bzw. sofort bei Rückkehr"
    why_human: "Echtes Zusammenspiel und Browser-Drosselung; die E2E simulieren die Sichtbarkeit"
  - test: "Nicht automatisierte Pfade: Dialog-Hinweis bei Feed-Reset, Konflikte bei Archiv-Zeilenaktionen, spätes Speicherergebnis im Task-Dialog (verwerfen, wieder öffnen, Unteraufgaben umschalten)"
    expected: "Verständliche Meldung, kein stiller Verlust, Fokus bleibt sinnvoll"
    why_human: "Zeitabhängige Abläufe; die Fixes der 3. Review-Iteration wurden nicht erneut reviewt"
---

# Phase 12: Sync, Konflikte und Fehler-UX - Verifikationsbericht

**Phasenziel:** Mehrere Nutzer sehen Änderungen der anderen zeitnah und verlässlich, Konflikte und Netzfehler sind sichtbar und für Screenreader zugänglich, ohne laufende Arbeit zu stören.
**Verifiziert:** 2026-12-29
**Status:** human_needed
**Erneute Verifikation:** Nein, erste Verifikation

Alle fünf Erfolgskriterien sind im Code vorhanden, verdrahtet und durch Tests abgedeckt. Blocker habe ich nicht gefunden. Offen sind die Handprüfungen (vor allem Screenreader) und eine Warnung zum Löschen von Kontakten.

## Zielerreichung

### Beobachtbare Wahrheiten

| # | Kriterium | Status | Beleg |
|---|-----------|--------|-------|
| 1 | Änderung von A erscheint bei B ohne Neuladen; verborgener Tab pausiert und holt nach | VERIFIED | `server/routes/changes.mjs` (Cursor, Echo-Filter, Reset) ist in `server/app.mjs:91` registriert; `src/data/poller.js` (5 s, `pause`/`wake`, ein Request); `src/app/sync.js` bindet `visibilitychange`, `focus`, `online`, `pageshow`; Board, Kontakte und Dashboard rufen `primeSync` vor dem ersten Laden. `sync.spec.js` |
| 2 | Bei Drag, offenem Dialog und Tippen springt nichts; danach Übernahme | VERIFIED | `isClosed()` in `sync.js` prüft laufende Geste und Schreibvorgang, modalen Dialog, Texteingabe und Popover; zusätzlich Gate direkt vor dem Tausch (`controller.js` `refresh`, `contacts/controller.js` `applyRemote`); `beginGesture` in `dnd.js` und `keyboard-move.js`; Fokus und Scroll in `swap`/`swapContacts`. `sync-busy.spec.js` |
| 3 | Gleichzeitiges Bearbeiten überschreibt nie still; Meldung, Eingabe bleibt, neu laden oder erneut anwenden | VERIFIED | `repository.js:498-504` verlangt bei `update` die Version; `reportConflict`/`reapply`/`loadCurrent` in `task/dialog.js`, `saveFailed` in `contacts/controller.js`, Entsprechungen für Spalten und Labels; Basisversion bleibt bis zur bewussten Wahl. `conflict.spec.js`. Siehe Warnung W-01 (Löschen) |
| 4 | Dezenter Hinweis, kurze Hervorhebung, höchstens eine höfliche Sammelansage | VERIFIED | `highlightRemote` (2 s) in Board und Kontakten; `sync.css` `.is-remote-changed` mit Forced-Colors-Umriss, Überblendung bei reduced motion aus (E2E); `createAnnounceThrottle` (15 s) und `announceQueued`; Statuszeile "Zuletzt aktualisiert". Das Dashboard aktualisiert laut Entscheidung nur die Zahlen |
| 5 | Offline, Timeout, 5xx sichtbar und angesagt mit manuellem Neuladen; Automatik abschaltbar | VERIFIED | `classifyError` (ohne Status gleich offline, damit auch Timeout); `sync-status.js` Banner, Ansage, Knopf `sync-refresh`; Markup in `board.html`, `contacts.html`, `dashboard.html`; Schalter im Popover und in `settings.html`, `join.autoRefresh` in `prefs.js`. `sync-errors.spec.js` |

**Score:** 5/5

### Artefakte

| Artefakt | Status | Details |
|----------|--------|---------|
| `server/routes/changes.mjs`, `server/migrations/0008_change_parent.sql` | VERIFIED | Echte Abfrage auf `change_log`; `/api/changes` steht in `UNTOUCHED_PATHS` |
| `src/data/poller.js`, `src/app/sync-logic.js` | VERIFIED | Von `sync.js` importiert und benutzt |
| `src/app/sync.js`, `src/app/sync-status.js` | VERIFIED | Per `import()` nur im Servermodus geladen |
| `src/ui/notify.js`, `modal.js`, `busy.js`, `toast.js` | VERIFIED | In den Dialogen benutzt |
| `styles/components/sync.css`, i18n DE/EN | VERIFIED | Konflikt-, Banner- und Ansage-Schlüssel vorhanden |

### Schlüsselverbindungen und Datenfluss

| Von | Nach | Status |
|-----|------|--------|
| Trigger / `change_log` | `GET /api/changes` | WIRED |
| `HttpRepository.changes` | Poller, dann Puffer in `sync.js` | WIRED |
| `sync.js` `change` (`remote: true`) | Board, Kontakte, Toolbar, Neuladen aus `repo.*.list()` | WIRED, echte Daten |
| `sync.js` `remotechange` | Hinweis in Task- und Kontakt-Dialog | WIRED |
| `sync.js` `status`/`success` | Banner und Statuszeile | WIRED |
| Schalter, `storage`-Ereignis | `sync.setEnabled` | WIRED |

### Stichproben (selbst ausgeführt)

| Prüfung | Ergebnis |
|---------|----------|
| `npm run lint` | grün |
| `node --test` für poller, sync-logic, busy, notify, budget | 58/58 |
| `npm run contrast` | 734 Prüfungen, alle AA |
| Suche nach TBD/FIXME/XXX/TODO/HACK in den geänderten Dateien | keine Treffer |
| Laufzeit-Abhängigkeiten im Server | unverändert `hono`, `@hono/node-server`, `postgres` |

Die vollen Suiten (Unit 700, Server 406, Perf 1, E2E 593, Server-E2E 181) stammen vom Orchestrator auf HEAD; ich habe sie nicht wiederholt. Playwright und Server-Tests habe ich nicht selbst gestartet. Probes: keine für diese Phase deklariert.

### Anforderungsabdeckung

In REQUIREMENTS.md sind Phase 12 genau SYNC-02, SYNC-04, SYNC-05 und SYNC-06 zugeordnet. Alle vier stehen in Plan-Frontmattern, keine ist verwaist.

| ID | Pläne | Status | Anmerkung |
|----|-------|--------|-----------|
| SYNC-02 | 01, 03, 04, 05, 07, 08, 09, 12, 13 | SATISFIED (mit W-01) | Ansage des Konflikts von Hand prüfen |
| SYNC-04 | 01, 02, 06, 08, 10, 12, 13 | SATISFIED | |
| SYNC-05 | 02, 04, 06, 07, 08, 10, 11, 13 | SATISFIED | Ansage von Hand prüfen |
| SYNC-06 | 02, 03, 04, 06, 10, 11, 13 | SATISFIED | Ansage von Hand prüfen |

ACC-07 taucht in Plan-Texten nur als Anteil auf und gehört zu Phase 14.

### Befunde

| ID | Datei | Schwere | Befund |
|----|-------|---------|--------|
| W-01 | `src/app/contacts/actions.js:14` | Warnung, Entscheidung erbeten | `repo.contacts.delete(id)` sendet keine `version`, Aufgaben, Spalten und Labels tun es. Löscht B einen Kontakt, den A gerade geändert hat und dessen Änderung bei B noch nicht angekommen ist, geschieht das ohne Meldung. "Rückgängig" stellt den Serverstand wieder her, und das Zeitfenster ist klein. Kriterium 3 (Bearbeiten) ist nicht verletzt, der Wortlaut von SYNC-02 ("Änderungen an Kontakten werden über Versionen geprüft") ist hier aber nicht erfüllt. Vorschlag: Version mitsenden oder die Abweichung ausdrücklich annehmen |
| I-01 | `12-REVIEW.md` IN-01 bis IN-14 | Info | Offen, u. a. doppeltes Board-Laden bei Reset, "Jetzt aktualisieren" endet still, wenn `wake()` den Abruf ablöst, `openTask`/`openCreate`/`restoreDraft` ohne Sitzungsbindung |
| I-02 | `12-REVIEW-FIX.md` | Info | Bekannte Restlücke: zwei verschiedene Aufgaben gleichzeitig beim Umschalten von Unteraufgaben; höchstens ein unnötiger Konflikthinweis, kein stiller Verlust |
| I-03 | `sync-status.js` | Info | Bei offenem Dialog wartet die Banner-Ansage bis zum Schließen; der Banner liegt solange hinter dem Modal (so entworfen) |
| I-04 | `.planning/ROADMAP.md` | Info | Phase 12 ist dort bereits als abgeschlossen (2026-12-29) markiert, REQUIREMENTS.md führt die vier IDs noch als "Pending". Vor dem Nachziehen die Handprüfungen beachten |

### Handprüfungen

Siehe `human_verification` im Frontmatter. Sie entsprechen den Abschnitten "Phase 12 Ausführung" und "Phase 12 Abnahme" in `.planning/MORNING-CHECKS.md`.

---

_Verifiziert: 2026-12-29_
_Verifier: Claude (gsd-verifier)_
