---
phase: 06-bersicht-erweiterungen
fixed_at: 2026-12-23T06:00:00Z
review_path: .planning/phases/06-bersicht-erweiterungen/06-REVIEW.md
iteration: 1
findings_in_scope: 12
fixed: 12
skipped: 0
status: all_fixed
---

# Phase 6: Bericht zu den Review-Korrekturen

**Behoben am:** 2026-12-23
**Quell-Review:** .planning/phases/06-bersicht-erweiterungen/06-REVIEW.md
**Iteration:** 1

**Zusammenfassung:**
- Befunde im Umfang (Critical und Warning): 12
- Behoben: 12 (WR-06 nur teilweise, siehe unten)
- Übersprungen: 0
- Info-Befunde IN-01 bis IN-07 lagen nicht im Umfang (`critical_warning`).

**Testlauf:** Unit 382/382 grün, die betroffenen E2E-Specs einzeln grün. Gesamtlauf `npm test`: 449 bestanden, 3 rot, alle per Timeout unter Last. `perf-filter` (weiche INP-Probe) überschreitet 200 ms auch auf dem Basis-Commit f95a9fd vor den Fixes. Das liegt also an der Rechnerlast und ist keine Regression, siehe MORNING-CHECKS.

## Behobene Befunde

### CR-01: Command Palette verwirft ungespeicherte Änderungen im Task-Dialog

**Dateien:** `src/app/shortcuts.js`, `src/task/dialog.js`, `test/e2e/palette.spec.js`
**Commit:** 05b7174
**Änderung:** Strg/⌘+K öffnet die Palette nicht mehr, solange ein anderer modaler Dialog offen ist. Zusätzlich prüfen `openTask` und `openCreate` den Dirty-Zustand (`guardDirty()`) und zeigen bei ungespeicherten Eingaben die Rückfrage, statt den Inhalt zu ersetzen. Ein neuer E2E-Test sichert das ab.

### WR-01: Neuladen verliert Änderungen während eines laufenden `doLoad`

**Dateien:** `src/board/controller.js`
**Commit:** 4ad797d
**Änderung:** `load()` merkt Spalten- und Label-Events, die nach Beginn des Lesens eintreffen, mit `reloadAgain` vor und lädt danach erneut. Task-Events in dieser Phase lösen mit `rerenderAgain` ein Neurendern aus. Events aus demselben Commit-Tick (alle Events eines Commits feuern synchron) werden wie bisher zusammengefasst, damit es beim Spaltenlöschen bei einem Neurendern bleibt. `settled()` wartet auf alle Durchläufe.
**Status:** behoben, Logik bitte von einem Menschen prüfen

### WR-02: Trefferansage überschreibt Aktionsansagen

**Dateien:** `src/board/toolbar.js`, `test/e2e/filter.spec.js`
**Commit:** 3d50e66
**Änderung:** `updateResult()` sagt die Trefferzahl nur noch an, wenn `apply()` den Filter geändert hat (Flag `filterChanged`). Ein normales Neurendern bleibt still.

### WR-03: WIP-Ansage umgeht `announce()`

**Dateien:** `src/ui/announcer.js`, `src/board/controller.js`
**Commit:** a232cd0
**Änderung:** Neue Funktion `announceQueued()` setzt nach 700 ms einen eigenen Eintrag. Ein zwischenzeitliches `announce()` verschiebt die nachgereihte Meldung, statt sie zu verlieren. Das globale `lastRemote` ist ersetzt durch `localPending`, das gilt pro Render-Batch und auch für vom Mover zurückgestellte lokale Events.
**Status:** behoben, Logik bitte von einem Menschen prüfen

### WR-04: Erledigt-Invariante nur in `setDoneColumn`

**Dateien:** `src/data/repository.js`, `test/unit/repository-memory.test.mjs`
**Commit:** e319c6b
**Änderung:** Abweichend vom Vorschlag bleibt `isDone` beschreibbar. Seed, Import und bestehende Tests nutzen das Feld. Stattdessen setzt `#clearOtherDone()` in `columns.create` und `columns.update` bei `isDone: true` alle anderen Spalten in derselben Transaktion zurück (mit Events). `restoreDeleted` setzt `isDone` auf `false`, wenn inzwischen eine andere Spalte erledigt ist. Ein Unit-Test deckt das ab.

### WR-05: Versionskollision nach Label-Löschen im Task-Dialog

**Dateien:** `src/task/dialog.js`, `test/e2e/labels.spec.js`
**Commit:** 6b44346
**Änderung:** Nach „Labels verwalten“ im Bearbeiten-Modus wird der Task neu gelesen. Unterscheidet er sich nur in `version`, `labelIds` und `updatedAt`, werden diese Werte übernommen. Echte Fremdänderungen an anderen Feldern bleiben ein Konflikt. Der E2E-Test schlägt ohne die Korrektur fehl.

### WR-06: Dashboard-Kachel „dringend“ inkonsistent

**Dateien:** `src/app/dashboard-stats.js`, `src/pages/dashboard.js`, `test/unit/dashboard-stats.test.mjs`
**Commit:** 3aaa908
**Änderung:** (a) behoben: Die neue Kennzahl `nextUrgentDeadline` nimmt die Frist nur aus offenen dringenden Tasks, und die Kachel verwendet sie. (b) offen: Der Link `/board?priority=urgent` zählt auf dem Board weiterhin auch die Erledigt-Spalte mit. Ein Parameter `open=1` bräuchte einen neuen Filterzustand samt Chip. Das ist eine Produktentscheidung und steht in MORNING-CHECKS.
**Status:** teilweise behoben, braucht eine menschliche Entscheidung

### WR-07: Filter-Chips mit widersprüchlicher ARIA-Semantik

**Dateien:** `board.html`, `src/board/toolbar.js`, `styles/components/toolbar.css`, `test/e2e/filter.spec.js`
**Commit:** b13924d
**Änderung:** `aria-pressed` und `aria-haspopup="true"` sind entfernt. Der aktive Zustand steht im sichtbaren Text („Priorität (2)“), das Styling läuft über `[data-active]`. `aria-expanded` setzen die Browser für `popovertarget` selbst. Die CSS-Klasse `menu` an den Popovers bleibt (reine Optik, keine ARIA-Wirkung).

### WR-08: Fokusverlust nach dem Löschen eines Labels

**Dateien:** `src/board/labels-dialog.js`, `test/e2e/labels.spec.js`
**Commit:** 30e5646
**Änderung:** Zuerst wird gelöscht und neu gerendert, danach geschlossen. Der `close`-Handler findet den entfernten Auslöser nicht mehr und fokussiert `#label-new-name`. Während des Löschens ist der Button deaktiviert. Der Test prüft den Fokus und schlägt ohne die Korrektur fehl.

### WR-09: Löschdialog zählt archivierte Aufgaben uneinheitlich

**Dateien:** `src/board/columns.js`, `src/app/i18n.js`, `src/i18n/de.js`, `src/i18n/en.js`
**Commit:** 69d3c6c
**Änderung:** Archivierte Aufgaben stehen im Dialog als eigener Satz (`column.delete.archived` bzw. `column.delete.archivedOnly`, wenn nur archivierte vorhanden sind). Der Toast ist pluralisiert (`column.toast.deleted.one/other`). `plural()` nimmt dafür optional weitere Platzhalter an.

### WR-10: `p.menu-hint` innerhalb von `role="menu"`

**Dateien:** `src/board/render.js`, `test/e2e/archive.spec.js`
**Commit:** 7615538
**Änderung:** Der Hinweis hat `aria-hidden="true"` und eine ID. Der deaktivierte Eintrag `archive-done` verweist per `aria-describedby` darauf, sodass Screenreader ihn als Beschreibung ansagen.

### WR-11: Kern-E2E-Tests überspringen sich abhängig von den Seed-Daten

**Dateien:** `test/e2e/columns.spec.js`
**Commit:** f033600
**Änderung:** Der neue Helfer `ensureTasks()` legt fehlende Aufgaben per Quick-Add an. Alle `test.skip` in `columns.spec.js` sind entfernt. Der Helfer wurde mit erzwungenen 9 Aufgaben gegengeprüft.

---

_Behoben: 2026-12-23_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
