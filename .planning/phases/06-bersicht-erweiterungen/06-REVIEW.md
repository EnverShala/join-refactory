---
phase: 06-bersicht-erweiterungen
reviewed: 2026-12-23T00:00:00Z
depth: standard
files_reviewed: 33
files_reviewed_list:
  - board.html
  - dashboard.html
  - help.html
  - settings.html
  - src/app/boot-page.js
  - src/app/dashboard-stats.js
  - src/app/fuzzy.js
  - src/app/palette.js
  - src/app/prefs.js
  - src/app/shortcuts.js
  - src/board/columns.js
  - src/board/controller.js
  - src/board/dnd.js
  - src/board/filter.js
  - src/board/keyboard-move.js
  - src/board/label-logic.js
  - src/board/labels-dialog.js
  - src/board/move.js
  - src/board/render.js
  - src/board/toolbar.js
  - src/board/wip-logic.js
  - src/boot/theme-init.js
  - src/data/repository.js
  - src/pages/board.js
  - src/pages/dashboard.js
  - src/pages/settings.js
  - src/task/dialog.js
  - src/task/form.js
  - styles/components/board.css
  - styles/components/toolbar.css
  - styles/components/labels.css
  - test/e2e/columns.spec.js
  - test/e2e/perf-filter.spec.js
findings:
  critical: 1
  warning: 11
  info: 7
  total: 19
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-23
**Depth:** standard
**Files Reviewed:** 33 (Quellcode vollständig, CSS und Tests stichprobenartig)
**Status:** issues_found

## Summary

Geprüft wurden die Phase-6-Änderungen (Spaltenverwaltung, WIP, Labels, Filter/URL-Zustand, Command Palette, globale Kürzel, Einstellungen, Dashboard). Positiv: Es gibt durchgängig kein `innerHTML`, die Nutzertexte laufen über `h()`/`textContent`, das URL-Parsing in `parseQuery` arbeitet mit Whitelists (UUID, Enum, `q` auf 100 Zeichen gekürzt), `setDoneColumn` läuft in einer Transaktion, und `columns.delete` verweigert das Löschen ohne `moveTasksTo` (Konflikt `not_empty`), sodass beim Löschen keine Aufgaben verloren gehen. Die Pre-Paint-Initialisierung (`theme-init.js`) prüft ebenfalls gegen eine Whitelist und ist mit der CSP `script-src 'self'` vereinbar.

Hauptproblem: Strg/⌘+K umgeht absichtlich den Overlay-Schutz. Wer aus der Palette eine Aktion startet, verwirft damit ohne Rückfrage ungespeicherte Änderungen im Task-Dialog. Dazu kommen eine Race Condition im zusammengefassten Neuladen, Live-Region-Ansagen, die sich gegenseitig überschreiben, Inkonsistenzen in den Dashboard-Zahlen, eine Versionskollision nach dem Löschen eines Labels und ARIA-Semantikfehler bei den Filter-Chips.

## Critical Issues

### CR-01: Command Palette verwirft ungespeicherte Änderungen im Task-Dialog (Datenverlust)

**File:** `src/app/shortcuts.js:81-85`, `src/app/palette.js:64-68, 94-99`, `src/task/dialog.js:43-51, 148-153`
**Issue:** `isPaletteCombo` wird vor `shouldHandle` ausgewertet und ignoriert damit sowohl `overlayOpen` als auch editierbare Ziele. Ist der Task-Dialog im Bearbeiten-Modus offen und hat er ungespeicherte Änderungen, legt sich die Palette per Strg+K darüber. Wählt man dort „Neue Aufgabe“ (`btn.click()` → `openCreate` → `renderEdit` → `frame()` → `teardown()` und `replaceChildren`) oder einen Task-Treffer (`board:open-task` → `openTask` → `renderView`), wird der Dialoginhalt ersetzt, ohne dass `dirty()` geprüft oder `askDiscard()` aufgerufen wird. Titel, Beschreibung, Subtasks und neu gewählte Anhänge gehen verloren. Bei Navigationsbefehlen (`location.assign`) gilt dasselbe, denn es gibt keinen `beforeunload`-Schutz.
**Fix:** Entweder die Palette nicht öffnen, solange ein anderes modales Dialogfenster offen ist, oder in `openCreate`/`openTask` den Dirty-Zustand respektieren:
```js
// shortcuts.js
if (isPaletteCombo(e)) {
  e.preventDefault();
  if (document.querySelector('dialog[open]:not(.palette)')) return; // kein Stapeln über Formularen
  if (!palette.isOpen()) palette.open(/* ... */);
  return;
}
// task/dialog.js – openCreate/openTask
if (dialog.open && dirty()) { askDiscard(); return; }
```

## Warnings

### WR-01: Zusammengefasstes Neuladen verliert Änderungen, die während eines laufenden `doLoad` eintreffen

**File:** `src/board/controller.js:172-181, 248`
**Issue:** `load()` gibt ein bereits laufendes `loadP` zurück, auch wenn `doLoad()` die Spalten und Tasks schon gelesen hat. Eine Spalten- oder Label-Änderung, die mitten im Laden ankommt (Remote-Tab, schnelle Folgeaktion), wird nie gerendert. `load2()` verwirft Task-Änderungen über `if (loadP) return;` ebenfalls, obwohl das laufende Laden diese Spalte womöglich schon fertig hat. Weil `settled()` auf genau dieses veraltete `loadP` wartet, kommen Fokus und Ansage in `columns.js` danach auf einem veralteten DOM an.
**Fix:** Ein Dirty-Flag setzen und nach Abschluss erneut laden:
```js
let reloadAgain = false;
function load() {
  if (loadP) { reloadAgain = true; return loadP; }
  loadP = (async () => {
    await Promise.resolve();
    do { reloadAgain = false; await doLoad(); } while (reloadAgain);
  })().finally(() => { loadP = null; });
  return loadP;
}
```
In `load2` gilt entsprechend: Läuft ein Laden, `reloadAgain = true` setzen statt still zu verwerfen.

### WR-02: Filter-Trefferansage überschreibt Aktionsansagen bei jedem Neurendern

**File:** `src/board/toolbar.js:86-102`, `src/board/controller.js:78-80, 258-298`
**Issue:** `applyFilter()` läuft bei jedem `rerender` und löst dabei `board:filtered` aus. `updateResult()` ruft bei aktivem Filter jedes Mal `announceDebounced(..., 500)` auf, also auch nach dem Verschieben einer Karte, nach Quick-Add, nach Remote-Änderungen und nach Spaltenaktionen. `announce()` leert die Live-Region (`replaceChildren`), sodass 500 ms später etwa die Ansage „Karte verschoben nach …“ oder „Spalte umbenannt“ durch „N Aufgaben gefunden.“ ersetzt wird. Das widerspricht WCAG 4.1.3: Statusmeldungen gehen verloren.
**Fix:** Nur ansagen, wenn sich der Filter selbst geändert hat, z. B. mit einem Flag, das `apply()` setzt und `updateResult()` wieder zurücksetzt. Alternativ nur ansagen, wenn sich `visible` gegenüber `lastCount` verändert hat und die Ursache eine Filteränderung war.

### WR-03: WIP-Ansage umgeht `announce()` und hängt sich an alte Meldungen an

**File:** `src/board/controller.js:31-34, 56-62`
**Issue:** `queueWipAnnounce` hängt nach 700 ms einen `<span>` direkt an `#announcer` an. Die Region hat `role="status"`, also implizit `aria-atomic="true"`. Screenreader lesen deshalb die ganze Region erneut vor, einschließlich der vorherigen Meldung (doppelte Ansage). Der Timer wird nie abgebrochen und lässt sich nicht mit `announce()` koordinieren: Ein `announce()` zwischen 0 und 700 ms setzt die Region zurück, und der WIP-Span landet dann hinter der neuen Meldung. Außerdem ist `lastRemote` ein einzelnes globales Flag. Kommen ein lokales und ein Remote-Event direkt nacheinander, entscheidet das zuletzt eingetroffene, ob die Ansage kommt oder fehlt.
**Fix:** Im Announcer eine Warteschlange vorsehen (`announceQueued(msg)`), die nach der aktuellen Meldung einen eigenen Eintrag setzt. Das Remote-Flag pro gerendertem Batch mitgeben statt global.

### WR-04: Erledigt-Invariante („genau eine Spalte“) wird nur in `setDoneColumn` durchgesetzt

**File:** `src/data/repository.js:266-287`, `src/data/schema.js:66, 181`
**Issue:** `isDone` bleibt über `columns.create`/`columns.update` frei beschreibbar (Feldliste `['title', 'isDone', 'wipLimit']`). `restoreDeleted` schreibt einen Spalten-Datensatz mit `isDone: true` zurück, ohne eine inzwischen gesetzte andere Erledigt-Spalte zu prüfen. So können zwei Erledigt-Spalten entstehen. Dann zeigt `computeStats.doneColumnId` nur die erste, die Archivfunktion und die Filterlogik behandeln dagegen beide als erledigt.
**Fix:** `isDone` aus den aktualisierbaren Feldern von `columns.update`/`create` entfernen (nur noch über `setDoneColumn`), und in `restoreDeleted` `isDone` auf `false` setzen, wenn bereits eine andere Spalte erledigt ist.

### WR-05: Label-Löschen aus dem offenen Task-Dialog erzeugt eine Versionskollision beim Speichern

**File:** `src/task/dialog.js:309-321`, `src/data/repository.js:404-411`
**Issue:** Im Bearbeiten-Modus kann man „Labels verwalten“ öffnen. Löscht man dort ein Label, das der bearbeitete Task trägt, erhöht `labels.delete` die `version` dieses Tasks. `state.task.version` bleibt dabei unverändert. Der anschließende Speichern-Versuch scheitert deshalb mit `ConflictError` (Toast `task.error.conflict`), obwohl der Nutzer keinen Konflikt verursacht hat. Je nach Konfliktpfad gehen die Eingaben verloren oder müssen wiederholt werden.
**Fix:** Nach `labelsDialog.open()` den Task neu laden und nur die Version übernehmen (`state.task = { ...state.task, version: fresh.version, labelIds: fresh.labelIds }`), oder beim Label-Konflikt gezielt neu einlesen und automatisch erneut versuchen.

### WR-06: Dashboard-Kachel „dringend“ ist inkonsistent mit Text und Ziel-Link

**File:** `src/pages/dashboard.js:78-83`, `src/app/dashboard-stats.js:31-39`
**Issue:** (a) Der Text „{n} dringend, nächste Frist {date}“ nimmt `nextDeadline` aus **allen** offenen Tasks, nicht aus den dringenden. Das angezeigte Datum kann also zu einer Aufgabe mit niedriger Priorität gehören. (b) `urgent` zählt nur offene Tasks (ohne Erledigt-Spalte). Der Link `/board?priority=urgent` filtert auf dem Board aber auch die Erledigt-Spalte mit. Kachelwert und Trefferzahl weichen dann voneinander ab.
**Fix:** Eine eigene `nextUrgentDeadline` aus `open.filter(t => t.priority === 'urgent')` berechnen. Für den Link entweder die Erledigt-Spalte im Board-Filter ausschließen (z. B. Parameter `open=1`) oder dringende Tasks inklusive der Erledigt-Spalte zählen.

### WR-07: Filter-Chips mit widersprüchlicher ARIA-Semantik

**File:** `board.html:71-78`, `src/board/toolbar.js:58-68`
**Issue:** Die Chips tragen gleichzeitig `aria-pressed` (Toggle-Button), `aria-haspopup="true"` (bedeutet `menu`) und `popovertarget`. Ein Klick öffnet aber ein Popover mit Checkbox- bzw. Radio-Fieldset und schaltet nichts um. Screenreader melden „Umschalter, gedrückt, Menü“, das Popover ist jedoch weder ein Menü, noch wird es per Klick umgeschaltet. `aria-expanded` fehlt (wird bei `popovertarget` nur teilweise implizit gesetzt). Das ist ein Verstoß gegen 4.1.2.
**Fix:** `aria-pressed` und `aria-haspopup` entfernen. Den aktiven Zustand trägt bereits der sichtbare Text („Label (2)“). Bei Bedarf `aria-haspopup="dialog"` setzen, und die Klasse `menu` an den Popovers durch eine neutrale Klasse ersetzen.

### WR-08: Fokusverlust nach dem Löschen eines Labels

**File:** `src/board/labels-dialog.js:143-147`
**Issue:** `dlg.close()` stellt das `close`-Event in die Warteschlange. Es feuert, bevor `repo.labels.delete()` (IDB) und `reload()` fertig sind. Zu diesem Zeitpunkt ist `trigger` (der Löschen-Button) noch verbunden und bekommt den Fokus. Danach ersetzt `renderList()` die Liste, der Button wird entfernt und der Fokus fällt auf `<body>` bzw. den Dialog. Das verletzt WCAG 2.4.3.
**Fix:** Zuerst löschen und neu laden, danach den Fokus explizit setzen:
```js
ok.addEventListener('click', async () => {
  try { await repo.labels.delete(label.id); await reload(); } catch (e) { await fail(e); }
  dlg.close(); // close-Handler findet trigger dann getrennt und fokussiert #label-new-name
});
```

### WR-09: Löschdialog der Spalte zählt archivierte Aufgaben uneinheitlich

**File:** `src/board/columns.js:125-159`
**Issue:** Der Dialogtext nutzt `active` (ohne archivierte Aufgaben), Pflichtauswahl und Toast nutzen `all.length` (mit archivierten). Enthält eine Spalte nur archivierte Tasks, erscheint „Die 0 Aufgaben dieser Spalte werden verschoben“, trotzdem ist eine Zielauswahl Pflicht. Der Toast meldet dann etwa „3 Aufgaben liegen in X“, obwohl dort keine sichtbar dazukommt. `column.toast.deleted` ist außerdem nicht pluralisiert („1 Aufgaben“).
**Fix:** Archivierte Aufgaben im Text separat ausweisen (z. B. „… plus {m} archivierte“) und den Toast über `plural('column.toast.deleted', all.length, …)` bilden.

### WR-10: `p.menu-hint` innerhalb von `role="menu"`

**File:** `src/board/render.js:104`
**Issue:** Das Spaltenmenü hat nun `role="menu"`. Ein `<p>` ohne Menü-Rolle ist darin kein erlaubtes Kind (ARIA „required owned elements“), axe meldet hier `aria-required-children`. Der Hinweis „keine erledigten Aufgaben“ ist für Screenreader im Menümodus nicht erreichbar.
**Fix:** Den Hinweis per `aria-describedby` an den deaktivierten Menüeintrag `archive-done` hängen und das `<p>` mit `role="none"` bzw. außerhalb des Menüs platzieren.

### WR-11: Kern-E2E-Tests überspringen sich abhängig von den Seed-Daten

**File:** `test/e2e/columns.spec.js:61, 113, 123`
**Issue:** Der Test „Löschen mit Aufgaben: … alle Aufgaben wandern“ (der zentrale Schutz gegen Datenverlust) und weitere Tests laufen per `test.skip(n === 0, …)` grün durch, wenn die erste Spalte zufällig leer ist. Ändern sich die Seed-Daten, fällt der Schutz unbemerkt weg.
**Fix:** Die benötigten Tasks im Test selbst anlegen (Quick-Add oder Repository-Aufruf per `page.evaluate`) und das bedingte Überspringen entfernen.

## Info

### IN-01: Listener-Leck in der Kürzel-Hilfe

**File:** `src/app/shortcuts.js:59-60`
**Issue:** Jeder Aufruf von `buildHelp()` registriert einen weiteren `localechange`-Listener. Nach jedem Sprachwechsel mit erneutem Öffnen kommt einer hinzu.
**Fix:** Den Listener einmalig auf Modulebene oder in `initShortcuts` registrieren.

### IN-02: Lücken im Kürzel-Gate

**File:** `src/app/shortcuts.js:8-9, 18-25`
**Issue:** `[contenteditable="plaintext-only"]` ist nicht ausgeschlossen. Ältere Safari-Versionen melden IME-Eingaben als `keyCode === 229` ohne `isComposing`.
**Fix:** `[contenteditable]:not([contenteditable="false"])` verwenden und zusätzlich `e.keyCode === 229` abfangen.

### IN-03: URL-Parameter `column` doppelt belegt

**File:** `src/task/dialog.js:56-64, 152`, `src/board/filter.js:94-95`
**Issue:** `?new=1&column=X` (Zielspalte für eine neue Aufgabe) wird von `parseQuery` als Spalten-Hervorhebung gelesen. Umgekehrt entfernt `setUrl` beim Öffnen und Schließen eines Dialogs ein `column`, das vom Dashboard stammt.
**Fix:** Getrennte Schlüssel verwenden (z. B. `col` für die Hervorhebung oder `newIn` für die Zielspalte).

### IN-04: Spaltentitel mit mehr als 40 Zeichen lassen sich nicht unverändert speichern

**File:** `src/board/columns.js:11, 64-72`
**Issue:** Das Schema erlaubt 60 Zeichen (`LIMITS.columnTitle`), die UI nur 40. Ein bestehender Titel mit 41 bis 60 Zeichen (Import, Altbestand) wird im Umbenennen-Dialog als ungültig abgelehnt.
**Fix:** Die Grenze an `LIMITS.columnTitle` koppeln.

### IN-05: Doppelte Zahl im Linknamen der Dashboard-Kacheln

**File:** `src/pages/dashboard.js:59-68, 84-110`
**Issue:** Der Linkname setzt sich aus `stat-value` („3“) und dem Label („3 überfällig“) zusammen. Screenreader lesen „3 3 überfällig, öffnet gefiltertes Board“.
**Fix:** `stat-value` mit `aria-hidden="true"` versehen, da die Zahl bereits im Label steht.

### IN-06: Eindeutige Label-Namen werden nur clientseitig geprüft

**File:** `src/board/labels-dialog.js:89, 119`
**Issue:** `isDuplicateLabel` prüft gegen eine lokale Momentaufnahme. Parallel geöffnete Tabs oder ein späteres Backend können Duplikate erzeugen.
**Fix:** Die Eindeutigkeit im Repository prüfen, z. B. mit einem normalisierten Namensindex.

### IN-07: INP-Probe nur in Chromium aussagekräftig

**File:** `test/e2e/perf-filter.spec.js:20-39`
**Issue:** `PerformanceObserver({ type: 'event' })` fehlt in WebKit/Firefox teilweise. Dann bleibt `__maxEvent` bei 0, und der weiche Check besteht trivial.
**Fix:** Den Test per `test.skip(browserName !== 'chromium')` explizit auf Chromium beschränken.

---

_Reviewed: 2026-12-23_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
