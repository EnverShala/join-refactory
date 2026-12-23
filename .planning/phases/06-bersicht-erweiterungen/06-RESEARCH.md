# Phase 6: Übersicht & Erweiterungen - Research

**Researched:** 2026-12-23
**Domain:** Vanilla-JS-Frontend (Dashboard, Spalten-/Label-Verwaltung, Filter/Suche, Command Palette, Einstellungen), a11y WCAG 2.2 AA
**Confidence:** HIGH (Codebasis direkt gelesen), MEDIUM bei Browser-Tastaturdetails (Layout-abhängig, siehe Annahmen)

**Phase-Requirement-IDs (aus ROADMAP.md Phase 6):** SUM-01, SUM-02, SUM-03, CUS-01, CUS-02, CUS-03, CUS-04, FLT-01, FLT-02, FLT-03, CMD-01, CMD-02, CMD-03

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** `/dashboard` ersetzt den Platzhalter aus Phase 3: Begrüßung (tageszeitabhängig, mit Namen), Kennzahlen je Spalte, Dringend-Anzahl mit nächster Frist, Überfällig. Die Kacheln verlinken ins gefilterte Board (z. B. `/board?priority=urgent`).
- **D-02:** Spalten werden direkt im Board über das Menü im Spaltenkopf verwaltet: umbenennen, WIP-Limit setzen (Überschreitung wird sichtbar mit Icon und Text sowie angesagt), als „Erledigt“-Spalte markieren, nach links oder rechts verschieben, löschen (Pflichtauswahl einer Zielspalte für enthaltene Tasks). „Spalte hinzufügen“ am Boardende.
- **D-03:** Labels werden in einem Dialog „Labels verwalten“ gepflegt (erreichbar aus Board-Toolbar und Task-Formular): anlegen, umbenennen, Farbe aus einer Palette mit 8 bis 10 kontrastgeprüften Farben, löschen (entfernt das Label von den Tasks, mit Bestätigung).
- **D-04:** Board-Toolbar mit Suchfeld (Titel und Beschreibung, entprellt) und Filter-Chips: Zuweisung, Label, Priorität, Fälligkeit (überfällig, heute, diese Woche, ohne Datum). Karten ohne Treffer werden ausgeblendet. Die Trefferzahl wird angesagt. Der Filterzustand spiegelt sich in Query-Parametern (teilbar). „Filter zurücksetzen“.
- **D-05:** Command Palette per Strg/⌘+K (`<dialog>`, Combobox-Muster mit `aria-activedescendant`): Navigation, „Task anlegen“, Task-Suche, Theme- und Sprachwechsel.
- **D-06:** Einzeltasten-Kürzel `n` (neuer Task), `/` (Suche), `?` (Kürzel-Hilfe) sind standardmäßig an und in den Einstellungen abschaltbar (WCAG 2.1.4). Sie greifen nie in Eingabefeldern.
- **D-07:** Eigene Seite `/settings` (Shell-Eintrag im Benutzermenü): Theme, Sprache, Dichte (kompakt/komfortabel), Einzeltasten-Kürzel an/aus. Phase 7 ergänzt Export, Import und „Alle Daten löschen“ bzw. „Konto löschen“.

### Claude's Discretion
- Fuzzy-Matching-Algorithmus der Palette (einfach, ohne Bibliothek), Kachel-Layout des Dashboards, wo Präferenzen gespeichert werden (UI-Prefs in localStorage gemäß `prefs.js`, kontobezogene Einstellungen in `meta`).

### Deferred Ideas (OUT OF SCOPE)
- Gespeicherte Filteransichten, Swimlanes: nicht in v1.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Beschreibung | Research-Unterstützung |
|----|--------------|------------------------|
| SUM-01 | Zeitabhängige Begrüßung mit Namen | `greetingKey(date)` DOM-frei; Name aus `account.name`/Gast-Name (`bootPage` onReady) |
| SUM-02 | Kennzahlen gesamt, pro Spalte, dringend, erledigt, nächste Deadline | `computeStats(tasks, columns, now)` DOM-frei, hängt am `isDone`-Flag, ignoriert archivierte Tasks |
| SUM-03 | Klick auf Kennzahl öffnet gefiltertes Board | Kachel = `<a href="/board?…">`; Board liest Parameter via `parseQuery` (validiert) |
| CUS-01 | Spalten umbenennen/hinzufügen/sortieren/löschen | `repo.columns.update/create/delete({moveTasksTo})`, `repo.moveColumn` existieren bereits |
| CUS-02 | Erledigt-Spalte per Flag | Schema hat `isDone`; neue atomare Methode `setDoneColumn` nötig (Eindeutigkeit) |
| CUS-03 | Weiches WIP-Limit mit Warnung | Schema hat `wipLimit` (1..99/null); UI-/Announcer-Logik neu |
| CUS-04 | Eigene Labels, kuratierte Farbpalette | Schema hat `LABEL_COLORS` (10 Namen); Farb-Tokens + Kontrast-Manifest neu |
| FLT-01 | Volltextsuche Titel/Beschreibung | `filter.js` `matches()` mit Diakritika-Normalisierung |
| FLT-02 | Filter Priorität/Person/Label/Fälligkeit | UND zwischen, ODER innerhalb Kategorien (UI-SPEC) |
| FLT-03 | Trefferzahl angesagt, Filter in URL | `announceDebounced` 500 ms, `replaceState`/`pushState`, `popstate` |
| CMD-01 | Strg/Cmd+K Palette mit Aktionen | `<dialog class="palette">`, global in `bootPage` |
| CMD-02 | Zugängliche Combobox | ARIA 1.2 Combobox/Listbox, `aria-activedescendant`, Fokus bleibt im Input |
| CMD-03 | Kürzel-Hilfe, Einzeltasten abschaltbar (2.1.4) | `shouldHandle(event)`, Pref `join.shortcuts`, Kürzel-Dialog |
</phase_requirements>

## Summary

Die Datenschicht ist für Phase 6 fast vollständig: `columns` haben schon `isDone` und `wipLimit` (1..99 oder `null`), `labels` haben `name` (max. 40) und `color` aus `LABEL_COLORS` (10 Werte: cyan, teal, green, amber, orange, red, pink, violet, blue, slate), `repo.moveColumn`, `columns.delete(id,{moveTasksTo})` (transaktional, Tasks werden ans Ende der Zielspalte gehängt) und `labels.delete` (Kaskade entfernt `labelIds` aus Tasks) existieren und sind in Phase 2 getestet [VERIFIED: src/data/repository.js, schema.js]. Es fehlen nur: (1) eine atomare Methode, die genau eine Erledigt-Spalte garantiert, (2) UI, (3) reine Logikmodule (Filter, Fuzzy, Statistik, Greeting, Shortcut-Gate), (4) Label-Farb-Tokens samt Kontrast-Manifest, (5) i18n-Schlüssel und Sprite-Icons.

Der größte Umbau liegt im Board: Toolbar, Spaltenmenü, „Spalte hinzufügen“, Label-Pillen statt neutraler Chips, Filter-Anwendung ohne Re-Render (nur `hidden` toggeln). Wichtige Fallstricke: der `repo`-`change`-Listener ruft bei Mehrfach-Events (z. B. Spalte löschen = N Task-Events + 1 Spalte) `load()` mehrfach auf, Drag/Tastatur-Move arbeiten mit `li[data-task-id]` im DOM (ausgeblendete Karten müssen aus der Geometrie fallen), und `section.column` ist ein von dnd/keyboard-move genutzter Selektor, die „Spalte hinzufügen“-Pseudospalte darf ihn nicht tragen.

Die Palette und die Einzeltasten-Kürzel hängen global in `bootPage` (alle geschützten Seiten). Deutsche Tastaturen erzeugen `/` und `?` mit Shift; das Shortcut-Gate darf deshalb nur Ctrl/Alt/Meta ablehnen, nie Shift. Kein neues npm-Paket nötig, null Laufzeit-Abhängigkeiten bleibt gewahrt.

**Primary recommendation:** Erst reine Logikmodule plus Repository-Erweiterung und Tokens (Welle 1, alles per `node:test`), dann Dashboard/Settings (simpel, entkoppelt), dann Board-Erweiterungen (Spalten, Labels, Filter), zuletzt global Palette/Kürzel und E2E/axe-Abdeckung.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Kennzahlen, Begrüßung | Browser (reine Funktion über Repo-Daten) | IndexedDB (Quelle) | Kein Backend in v1; Logik DOM-frei für Unit-Tests |
| Spalten-/Label-CRUD, WIP, Done-Flag | Repository (Domänenschicht) | Browser-UI | Validierung und Transaktionen gehören ins Repository (Backend-Austausch in v2) |
| Filter/Suche | Browser (DOM `hidden` + reine `matches()`) | URL (History API) | Daten liegen lokal; URL ist teilbarer Zustand |
| Filterzustand teilen | URL-Query | — | Deep-Link-Konvention aus CLAUDE.md (Query statt Hash) |
| Command Palette, Kürzel | Browser (global, `bootPage`) | — | Muss auf jeder geschützten Seite funktionieren |
| UI-Prefs (Dichte, Kürzel an/aus, Theme, Sprache) | localStorage | `<html>`-Attribute, Inline-Script (`theme-init.js`) | Vor erstem Paint nötig; gerätebezogen, kein Konto-Datum |
| Seiten-Routing | MPA (statische HTML + Modul pro Seite) | — | Projektentscheidung |

## Standard Stack

Keine neuen Pakete. Alles ist nativ (HTML, CSS, ES-Module) und baut auf vorhandenen Modulen auf.

### Core (vorhanden, wiederverwenden)
| Modul | Zweck | Verwendung in Phase 6 |
|-------|-------|-----------------------|
| `src/ui/dom.js` (`h`, `icon`) | DOM ohne innerHTML (ESLint verbietet HTML-Sinks) | Alle neuen Renderer |
| `src/ui/dialog.js` (`openDialog`, `initDialogs`) | `<dialog>` mit Fokus-Rückgabe | Palette, Label-Dialog, Spalten-Dialoge, Kürzel-Dialog |
| `src/ui/menu.js` (`positionMenu`, `initMenus`) | Popover-Menü | Spaltenmenü, Filter-Popover |
| `src/ui/announcer.js` (`announce`, `announceDebounced`) | Live-Region `#announcer` | Trefferzahl (500 ms), WIP, Speichern-Ansagen |
| `src/ui/toast.js`, `src/ui/form-errors.js` | Rückmeldung, Feldfehler | Fehler/Bestätigungen |
| `src/board/due.js` (`daysUntil`, `dueStatus`) | Lokale Tagesgrenze | Filter „heute/diese Woche/überfällig“, Dashboard |
| `src/data/schema.js` (`LABEL_COLORS`, `LIMITS`) | Whitelists | Label-Farben, WIP-Max |
| `src/app/prefs.js` | Theme/Sprache | Erweiterung um Dichte und Kürzel |

### Neu (selbst zu schreiben, DOM-frei wo möglich)
| Modul | Zweck |
|-------|-------|
| `src/board/filter.js` | `matches(task, filter, ctx)`, `parseQuery(search, known)`, `serializeQuery(filter)`, `normalizeText()` |
| `src/app/fuzzy.js` | Teilsequenz-Scoring (Präfix > Wortanfang > Teilsequenz), Umlaut-Normalisierung |
| `src/app/dashboard-stats.js` | `computeStats()`, `greetingKey(date)` |
| `src/app/shortcuts.js` | `shouldHandle(event, {enabled, hasOpenOverlay})`, Registrierung |
| `src/app/palette.js` | Palette-Dialog (Combobox) |
| `src/board/columns.js` (+ Dialoge) | Spaltenmenü, Hinzufügen, WIP-Logik (`wipState(count, limit)` DOM-frei) |
| `src/board/labels-dialog.js` | Labels verwalten |
| `src/board/toolbar.js` | Suche, Chips, URL-Sync |
| `src/pages/dashboard.js`, `src/pages/settings.js` | Seiten-Module (je ein `bootPage`) |

### Alternatives Considered
| Statt | Möglich | Tradeoff |
|-------|---------|----------|
| Eigenes Fuzzy | fuse.js | Laufzeit-Abhängigkeit, verboten (QLT-03/check-deps). ~30 Zeilen reichen für ≤ 200 Tasks |
| Anchor Positioning für Filter-Popover | `positionMenu` (JS) | Anchor Positioning ist nicht überall Baseline; vorhandenes `positionMenu` weiterverwenden |

**Installation:** keine. **Package Legitimacy Audit:** Phase installiert keine externen Pakete; slopcheck nicht nötig. `npm run deps` (check-deps) muss weiter grün bleiben.

## Architecture Patterns

### System Architecture Diagram

```
URL (?q&assignee&label&priority&due&column)
        │ parseQuery (Whitelist, UUID-Check)
        ▼
 ┌──────────────── Board-Seite (board.js) ─────────────────┐
 │ toolbar.js ──filterState──► applyFilter()                │
 │   ▲ popstate/Chip/Suche        │ matches() je Task        │
 │   │ pushState/replaceState     ▼                          │
 │   └──────────────        <li hidden> toggeln (kein Re-Render)
 │                                │ Trefferzahl               │
 │                                ▼ announceDebounced(500)    │
 │ controller.js ◄─ repo 'change' (coalesced load) ◄─ IndexedDB│
 │   renderColumn → Spaltenmenü / WIP-Badge / Label-Pillen    │
 │ columns.js, labels-dialog.js ──► repo.columns/labels.*     │
 └─────────────────────────────────────────────────────────┘
bootPage (alle geschützten Seiten)
 ├─ shortcuts.js: keydown ─ shouldHandle ─► n / "/" / ? / Ctrl+K
 └─ palette.js: <dialog> Combobox ─ fuzzy.js ─► Navigation | Task anlegen
                                                | Theme/Sprache (prefs.js)
                                                | Task öffnen (/board?task=id)
Dashboard-Seite: repo.tasks/columns.list ─► computeStats ─► <a class="stat-tile"> ─► /board?…
Einstellungen: prefs.js (Theme, Sprache, Dichte, Kürzel) ─► localStorage + <html data-*>
```

### Recommended Project Structure
```
src/app/   fuzzy.js palette.js shortcuts.js dashboard-stats.js (+ prefs.js erweitert)
src/board/ filter.js toolbar.js columns.js labels-dialog.js wip-logic.js (+ render.js, controller.js angepasst)
src/pages/ dashboard.js settings.js (board.js erweitert)
styles/components/ stats.css toolbar.css palette.css labels.css settings.css (+ tokens in 10-tokens.css)
test/unit/ filter fuzzy dashboard-stats shortcuts wip-logic labels-dialog-logic
test/e2e/  dashboard columns labels filter palette settings (+ a11y.spec erweitert)
```

### Pattern 1: Filter als reine Funktion, Anwendung per `hidden`
**What:** `matches(task, f, {now, doneColumnIds})`: UND zwischen Kategorien, ODER innerhalb. Suche über normalisierten Text (`toLocaleLowerCase` + NFD + `\p{M}` entfernen). Anwendung: einmal über alle `li[data-task-id]` iterieren und `li.hidden` setzen; Task-Daten aus einer `Map<id, task>`, die der Controller beim Rendern pflegt (nie aus dem DOM lesen). Kein Re-Render, daher kein Fokusverlust, INP minimal.
**When to use:** jede Filteränderung, nach jedem Re-Render (`renderOne` ruft `applyFilter` auf).
```js
// Quelle: Projektkonvention (DOM-freie Logik, node:test)
export function matches(task, f, { now = new Date(), doneIds = new Set() } = {}) {
  if (f.q && !norm(`${task.title} ${task.description}`).includes(norm(f.q))) return false;
  if (f.priority.length && !f.priority.includes(task.priority)) return false;
  if (f.assignee.length) {
    const none = f.assignee.includes('none') && task.assigneeIds.length === 0;
    if (!none && !task.assigneeIds.some((id) => f.assignee.includes(id))) return false;
  }
  if (f.label.length && !task.labelIds.some((id) => f.label.includes(id))) return false;
  if (f.due && !dueMatches(task, f.due, now, doneIds)) return false;
  return true;
}
```
Fälligkeit: `overdue` = `dueStatus(...)==='overdue'` (Tasks in Erledigt-Spalte nie überfällig, wie `due.js`); `today` = `daysUntil===0`; `week` = 0..6 Tage (Entscheidung: rollierende 7 Tage ab heute, nicht Kalenderwoche, da locale-unabhängig); `none` = `dueDate===null`.

### Pattern 2: URL-Zustand
`parseQuery(search, {columnIds, labelIds, contactIds})` liefert nur gültige Werte (Enum-Whitelist für `priority`/`due`, UUID-Prüfung `isUuid` aus schema.js für `label`/`assignee`/`column`, Sonderwert `assignee=none`), unbekannte/ungültige Teile werden verworfen (UI-SPEC). Mehrfachwerte kommagetrennt. `serializeQuery` lässt leere Kategorien weg und erhält fremde Parameter (`task`, `new`, `archive`) bei `replaceState`/`pushState` (über `new URLSearchParams(location.search)` modifizieren, nicht neu bauen), sonst bricht der Task-Dialog-Deep-Link (`syncFromUrl` in `task/dialog.js` liest `task`/`new`).
`popstate` existiert bereits für den Task-Dialog (`dialog.js:318`): der Toolbar-Handler muss zusätzlich Filter aus der URL neu anwenden und die Chips synchronisieren.
`column`-Parameter ist kein Filter: Spalte per `scrollIntoView({inline:'center'})` hervorheben, Fokus nicht stehlen.

### Pattern 3: Atomare Erledigt-Spalte
Zwei `columns.update`-Aufrufe (alte Markierung entfernen, neue setzen) sind nicht atomar und kollidieren mit der Versionsprüfung. Neue Repository-Methode `setDoneColumn(id | null)` in einem `#write(['columns'], …)`: alle Spalten mit `isDone` und ≠ id auf `false`, Zielspalte `true`, `version+1`, Events `columns/update` je geänderter Spalte. Test in `repository-memory.test.mjs`; IDB-Pfad per `repository-idb.spec.js`-Muster. Seed legt bereits genau eine Done-Spalte an (`seedDefaultColumns`).

### Pattern 4: Spaltenmenü
`render.js` erzeugt heute ein Menü nur für die Done-Spalte (Archivieren). Ersetzen durch ein Menü für jede Spalte: Umbenennen, WIP-Limit, Erledigt-Markierung, Links/Rechts, Löschen, bei Done-Spalte zusätzlich „Alle erledigten archivieren“ (Selektor `data-action="archive-done"` und `menu-${id}` unverändert lassen, `archive.js` hängt daran). Pfeiltasten-Navigation: `ui/menu.js` bietet sie nicht, `board/move-menu.js` enthält das Muster (`items()`, keydown) und sollte für das Spaltenmenü als kleine geteilte Hilfe (`ui/menu-keys.js`) extrahiert oder dessen Schleife kopiert werden. Einträge am Rand: `aria-disabled="true"` plus Klick/Enter ignorieren (nicht `disabled`, bleibt fokussierbar).
Links/Rechts: `repo.moveColumn(id, {beforeId|afterId})` mit Nachbar-ID aus aktueller Reihenfolge; nach `change` lädt der Controller neu; Fokus auf Spaltenmenü-Knopf der verschobenen Spalte, Ansage „Spalte {Name} an Position {n} von {m}“.
Löschen: Dialog mit Select (Pflichtauswahl), `repo.columns.delete(id,{moveTasksTo})`; leere Spalte ohne Select. Letzte Spalte: Eintrag `aria-disabled`. Archivierte Tasks zählen zu `byColumn`: auch sie wandern (kein Datenverlust), die Zählung im Dialog muss archivierte Tasks mitnennen oder die Meldung nur aktive anzeigen und archivierte stillschweigend mitnehmen (Entscheidung: Text nennt aktive Tasks; Toast-Zahl = alle verschobenen).

### Pattern 5: WIP-Limit (weich)
`wipState(count, limit)` → `{over: boolean, text}`; Badge im Spaltenkopf: „{n} von {max}“, bei `n > max` zusätzlich Icon `triangle-alert`, 2px-Rahmen, `data-over`. Ansage nur beim Wechsel `nicht über → über` aufgrund einer Nutzeraktion (Controller hält `Map<columnId, boolean>`; beim ersten Laden und bei Remote-Events nicht ansagen, sonst Dauer-Geplapper). `n === max` ist nicht über. Ablage wird nie blockiert. Zusätzliche Ansage in `move.js`-Pfaden (Drop in volle Spalte): die Controller-Prüfung nach `rerender` deckt das ab, weil jede Verschiebung ein Re-Render der betroffenen Spalten auslöst.

### Pattern 6: Command Palette (ARIA 1.2 Combobox)
`<dialog class="palette" aria-label="Befehle">`: `<input role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list" aria-activedescendant>`; `<ul role="listbox" id="palette-list">` mit `role="group" aria-labelledby` je Gruppe, `<li role="option" id aria-selected>`. Fokus bleibt immer im Input; ↑/↓ ändern nur `aria-activedescendant` und `aria-selected` (mit Wrap-around), Enter führt aus, Esc schließt (nativ `cancel`), Home/End bleiben im Textfeld. Ansage der Trefferzahl über eine eigene `role="status"`-Region im Dialog (nicht `#announcer`, der liegt hinter dem modalen Dialog `inert`; hinter `showModal()` ist der Rest der Seite `inert`, Live-Regionen außerhalb werden nicht zuverlässig gelesen) [ASSUMED: Screenreader-Verhalten, MORNING-CHECK]. Gleiches Risiko betrifft Ansagen aus Dialogen heraus allgemein: Palette-Aktionen schließen den Dialog zuerst, danach wird `announce` aufgerufen (Theme/Sprache nutzen bereits globale `themechange`/`localechange`-Ansagen).
Task-Suche: beim Öffnen einmal `repo.tasks.list()` (nicht archivierte) plus `columns.list()` in einen Cache; je Tastendruck nur `fuzzy` über Cache. Repository öffnen: `openRepository(account.id)` lazy beim ersten Öffnen (Dashboard/Kontakte/Settings haben kein Repo-Boot); `openRepository` nutzt `data/index.js` und muss pro Seite eine Instanz teilen (prüfen, ob es cached; sonst Instanz aus `onReady` reichen).
Aktionen: „Aufgabe anlegen“: auf `/board` `taskDialog.openCreate()` (über `root`-Event `palette:new-task` oder direkten Button-Klick `[data-action="new-task"]`), sonst `location.assign('/board?new=1')`. Navigation: `location.assign`. Theme/Sprache: `setTheme`/`setLocale(..., {persist:true})`.
Fuzzy: Score = 3 Präfix, 2 Wortanfang, 1 Teilsequenz, sonst ausgeschlossen; Tiebreak kürzere Länge, dann Originalreihenfolge (stabil); normalisieren mit NFD und `\p{M}`-Entfernung (ä→a). Ohne Eingabe: alle Aktionen und Navigation, keine Tasks.

### Pattern 7: Einzeltasten-Kürzel (WCAG 2.1.4)
Ein einziger `keydown`-Listener am `document`. `shouldHandle(e, ctx)` (rein, testbar): false bei `e.defaultPrevented`, `e.isComposing`, `ctrlKey||altKey||metaKey` (Shift **nicht** ablehnen, da `/` und `?` auf DE-Layout Shift brauchen, `?` auf US ebenfalls), `e.repeat`, Ziel in `input, textarea, select, [contenteditable], [role=combobox], [role=textbox]`, bei offenem `dialog[open]` oder `:popover-open`, bei aktivem Drag/Grab (`.board[data-grab]`/Phase-5-Zustand prüfen), wenn Pref aus. Verglichen wird `e.key` (`'n'`, `'/'`, `'?'`), nicht `e.code`. Strg/⌘+K: `(e.ctrlKey||e.metaKey) && !e.altKey && e.key.toLowerCase()==='k'`, `preventDefault()`, auch aus Eingabefeldern; AltGr (Ctrl+Alt) ausschließen. Strg/Cmd+K bleibt auch bei deaktivierten Einzeltasten aktiv (Modifier-Kürzel fallen nicht unter 2.1.4).
Bestehende Leertaste-Greifen aus Phase 5 ist fokusgebunden (nur auf der Karte aktiv, 2.1.4 Ausnahme „nur bei Fokus“); in der Kürzel-Hilfe nennen.
Pref: `localStorage['join.shortcuts']` (`'off'` = aus, sonst an), Default an. Beim Wechsel Ansage „Einstellung gespeichert“.

### Pattern 8: Einstellungen und Dichte
Existenzfall: Die Dichte gibt es schon (`join.density`, `.board[data-density]`, Segmented im Board-Kopf, E2E `board.spec.js` „density“ prüft `.board[data-density]` und `localStorage join.density`). UI-SPEC will `data-density` am `<html>` und Key `density`. Entscheidung: Key bleibt `join.density` (bestehende Nutzerwahl nicht verlieren, Namensschema `join.*`), Quelle der Wahrheit ist `<html data-density>`, `theme-init.js` liest sie (Whitelist `compact`/`comfortable`), `prefs.setDensity` setzt `<html>` und spiegelt auf `.board`, damit der bestehende Test grün bleibt; CSS-Selektor in `board.css:219` auf `:root[data-density="compact"] .board` plus `.board[data-density="compact"]` erweitern. Das Dichte-Segmented im Board-Kopf bleibt (nutzt dieselbe `setDensity`), Settings bietet dasselbe. `test/unit/theme-init.test.mjs` erweitern.
Theme/Sprache auf `/settings`: `initPrefs` bindet bereits `[data-pref="theme"]`/`[data-pref="lang"]`: dieselbe Markup-Struktur (`fieldset.segmented`) verwenden, dann funktioniert es ohne neue Logik. Beachten: Die Seite hat zugleich die Segmented-Gruppen im Benutzermenü (gleiche `name="theme"`/`name="lang"`, siehe `dashboard.html`); doppelte Radio-Gruppen mit gleichem `name` im selben Formular-Kontext würden sich gegenseitig abwählen: Radios in der Settings-Seite mit eigenem `name` (`settings-theme`) versehen oder die Gruppe im Menü auf der Settings-Seite weglassen; `initPrefs` setzt `checked` anhand `value`, nicht `name`, daher funktionieren eigene Namen.
Schalter: `<input type="checkbox" role="switch">` mit sichtbarem Text „An/Aus“; Änderung über `change`.

### Pattern 9: Dashboard
Ein Seitenmodul `dashboard.js` (`bootPage({guard:'protected', onReady})`): Repo öffnen, `tasks.list()` + `columns.list()`, `computeStats`, Kacheln per `h()`. Begrüßung: Name `account.name` (Gast: `t('shell.guest')`). `<html lang>`-konforme Formatierung über `fmtDate`. Aktualisierung bei `repo` `change` (Remote-Tab) per erneutem `computeStats` und Ersetzen des Kachel-Containers (Fokus: aktive Kachel wird nach `href` wiedergefunden).
`computeStats`: aktive Tasks = nicht `archived`; `total`; `perColumn` in Spaltenreihenfolge (Zähler + `wipLimit`); `urgent` = aktive Tasks `priority==='urgent'` und nicht in Done-Spalte (Entscheidung); `done` = aktive Tasks in `isDone`-Spalten; `overdue` = `dueStatus==='overdue'` (Done ausgenommen); `nextDeadline` = früheste `dueDate >= heute` über offene Tasks (`{task, date}` oder `null`; Überfällige zählen nicht). Links: gesamt `/board`, Spalte `/board?column=<id>`, dringend `/board?priority=urgent`, überfällig `/board?due=overdue`, erledigt `/board?column=<doneId>`, nächste Frist `/board?task=<id>` [SUM-03: jede Kennzahl führt zum passenden Board-Zustand]. Leerer Zustand: kein Task und keine Spalten-Tasks → Hinweis plus Button „Aufgabe anlegen“ (`/board?new=1`).
Tageszeit: `greetingKey(date)`: Stunde 5..11 `morning`, 12..17 `day`, sonst `evening` (lokale Zeit, `date.getHours()`).

### Pattern 10: Labels
`LABEL_COLORS` hat 10 Namen, passend zu UI-SPEC (Palette: Blau, Türkis, Grün, Gelb, Orange, Rot, Rosa, Violett, Grau, Braun). Zuordnung Schema→UI-Name inkonsistent: `cyan`/`teal` (beide türkisfarben) und `blue`/`slate`, kein Braun; UI-SPEC listet „Braun“ statt `cyan`. Entscheidung: Schema-Werte unverändert lassen (Bestandsdaten, Demo-Seed und Default-Labels nutzen sie: `default-labels.js`, `demo-*.js`) und je Wert ein Token-Paar `--label-<color>-bg/-fg` definieren; Anzeigenamen per i18n (`label.color.cyan` …). Beim Planen prüfen, ob Brown gewünscht ist: dann `slate` → Grau und `cyan`→ Blau-Grün; **kein** Schema-Wechsel in Phase 6 (Migration nicht nötig). Siehe Open Question 1 (RESOLVED).
Kontrast: Pillen-Text 4,5:1 gegen Pillen-Hintergrund; Pillen-Rand 3:1 gegen Karte; alle 10 Farben × 2 Themes × (Text, Rand) in `tools/contrast-pairs.mjs` aufnehmen (Stack `glass-in-col`, `glass-in-col-glow`), `npm run contrast` ist das Gate. Farbe nie alleiniger Informationsträger: Name immer sichtbar (Pille zeigt Text).
Pille ersetzt in `renderCard` den neutralen Chip: `h('span', {class:'label-pill', 'data-color': label.color}, label.name)`. `data-color` stammt aus der Whitelist (Schema validiert), CSS selektiert `[data-color="red"]`: keine Inline-Styles (CSP `style-src 'self'`).
Dialog: Liste mit editierbarem Namensfeld (speichern bei `change`), Farb-Radiogruppe (`fieldset` mit `legend`, native Pfeiltasten), Löschen mit Bestätigung (Zahl betroffener Tasks vorab per `tasks.list()` zählen). Eindeutiger Name je Konto: Repository prüft das nicht, UI prüft case-insensitiv/normalisiert (`isDuplicateLabel(name, labels, exceptId)` reine Funktion) und zeigt Feldfehler (`form-errors.js`); max. 24 Zeichen per `maxlength` (Schema erlaubt 40, UI strenger, keine Schemaänderung). Veraltete Version (`ConflictError`) beim `update`: Label neu laden und erneut versuchen oder Toast; `version` aus dem zuletzt geladenen Datensatz mitsenden.
Task-Formular: Labels dort zeigen Pillen-Vorschau; Button „Labels verwalten“ öffnet den Dialog (Dialog-in-Dialog, `openDialog(dialog, trigger)` gibt Fokus zurück); nach `close` Labels im Formular neu aus dem Repo laden, ohne bereits getroffene Auswahl zu verlieren (Set der gewählten IDs behalten, gelöschte IDs verwerfen).

### Anti-Patterns to Avoid
- **Filter durch Re-Render:** Spalten komplett neu zu rendern bei jedem Tastendruck zerstört Fokus und kostet INP. Nur `hidden` toggeln.
- **Pseudospalte als `section.column`:** dnd/keyboard-move/`columnIds`-Helper iterieren `section.column`. „Spalte hinzufügen“ als `div.column-add`.
- **Zustand im DOM statt in Daten:** Task-Daten für Filter aus einer Map, nicht aus Textinhalten.
- **`e.code` für Kürzel:** layoutabhängig (`Slash` ist auf DE nicht `/`). `e.key` nutzen.
- **`e.shiftKey` ablehnen:** bricht `/` und `?` auf DE-Layout.
- **`innerHTML`/Inline-Styles:** ESLint und CSP verbieten sie.
- **Jede Kennzahl als Button:** Kacheln sind Links (Navigation).

## Don't Hand-Roll

| Problem | Nicht bauen | Stattdessen | Warum |
|---------|-------------|-------------|-------|
| Modale Fokusfalle, Esc, inert | eigene Falle | native `<dialog>.showModal()` via `openDialog` | Erledigt Fokusfalle, `inert`, Top Layer |
| Menü/Popover Light-Dismiss | eigene Outside-Click-Logik | `popover` + `positionMenu` | Browser regelt Esc/Light-Dismiss |
| Reihenfolge von Spalten/Tasks | eigene Index-Arithmetik | `repo.moveColumn`/`moveTask` (Fractional Index) | Renummerierung, Konflikte im Repo gelöst |
| Spalte löschen mit Tasks | Tasks einzeln verschieben | `repo.columns.delete(id,{moveTasksTo})` | Ein Tx, Undo-Snapshot, kein Datenverlust |
| Label-Kaskade | Tasks selbst bereinigen | `repo.labels.delete(id)` | Entfernt `labelIds` atomar |
| Datum/Plural/Sortierung | Eigene Formatter | `Intl` + vorhandene `fmtDate`/`plural` in `i18n.js` | Lokalisierung, DST |
| Radiogruppe Farbwahl | Eigene Pfeiltastenlogik | native `<input type="radio">` gleiche `name` | Pfeiltasten, Gruppenfokus kostenlos |
| Debounce der Ansage | eigener Timer | `announceDebounced(msg, {}, 500)` | existiert, verwirft Vorgänger |
| Fuzzy-Suche | Bibliothek | ~30 Zeilen `fuzzy.js` | Laufzeit-Abhängigkeiten verboten |

**Key insight:** Das Repository enthält bereits die schwierigen, transaktionalen Teile. Phase 6 ist überwiegend UI und reine Logik.

## Runtime State Inventory

Kein Rename/Refactor, aber zwei Migrationsberührungen:

| Category | Items Found | Action Required |
|----------|-------------|-----------------|
| Stored data | Bestehende Konten haben genau eine Done-Spalte (Seed), Labels mit `color` aus `LABEL_COLORS`, `wipLimit: null` | Keine Datenmigration. Neue Methode `setDoneColumn` schreibt nur `isDone`. DB-Version unverändert |
| Live service config | None (kein Backend) | None |
| OS-registered state | None | None |
| Secrets/env vars | None | None |
| Build artifacts | `localStorage['join.density']` existiert, Speicherort bleibt | Key nicht umbenennen (sonst geht die Nutzerwahl verloren) |

## Common Pitfalls

### Pitfall 1: Mehrfach-Reload durch Ereignisflut
**What goes wrong:** `controller.js` ruft bei jedem `change` einer Spalte/eines Labels/Kontakts `load()` auf. `columns.delete` mit Verschiebung feuert 1 + N Events (Spalte + `tasks/move`), die Tasks-Events laufen über `load2` (microtask-coalesced), die Spalten-Events über direktes `load()`. Parallele `load()`-Läufe rendern doppelt und können Fokus/Quick-Add-Zustand überschreiben.
**How to avoid:** `load()` coalescen wie `load2` (Flag + `await Promise.resolve()`), Reihenfolge: Spalten/Lookups zuerst, dann Tasks. Test: E2E „Spalte löschen mit 3 Tasks rendert einmal“ (Zähler über `MutationObserver` auf `.board` oder Zählung `column`-Knoten).
**Warning signs:** Flackern, Fokus springt, doppelte Ansagen.

### Pitfall 2: Ausgeblendete Karten im Drag/Tastatur-Move
**What goes wrong:** `dnd.js:32/52` und `keyboard-move.js:39` arbeiten mit `li[data-task-id]` im DOM. `hidden` setzt `display:none`: `getBoundingClientRect` liefert 0, Mittelpunkte kollabieren; Tastatur-Schritte „eine Position weiter“ landen unsichtbar.
**How to avoid:** Geometrie und Schritt-Reihenfolge nur über sichtbare Karten (`li:not([hidden])`); `afterId`/`beforeId` aus dem benachbarten **sichtbaren** Task bilden (echte Task-ID, damit bleibt die Fractional-Rangberechnung gegen die volle Liste im Repo korrekt, das erfüllt die UI-SPEC-Vorgabe ohne Sonderlogik). Positionsansage („Position n von m“) bezieht sich auf sichtbare Karten und sollte bei aktivem Filter „(gefiltert)“ nicht nötig machen; Entscheidung: Ansage unverändert, nur sichtbare zählen.
**Warning signs:** E2E: Filter aktiv, Karte per Tastatur verschieben, Reihenfolge im Repo prüfen.

### Pitfall 3: Shift-Tasten auf deutschem Layout
`/` = Shift+7, `?` = Shift+ß. Gate, das Shift ablehnt, macht `/` und `?` für DE-Nutzer unbenutzbar. Außerdem AltGr = Ctrl+Alt: darf nie als Strg+K gelten. Playwright-Test mit `page.keyboard.press('Shift+7')` ist layoutunabhängig nicht aussagekräftig; stattdessen `keyboard.press('/')` und `('?')` (setzt `key`) sowie reine Unit-Tests von `shouldHandle` mit synthetischen Event-Objekten.

### Pitfall 4: Browser-Reservierung von Strg+K
Firefox/Chrome binden Strg+K an die Adressleisten-Suche; `preventDefault()` im `keydown` funktioniert, solange das Event die Seite erreicht (Seiten-Fokus). In Firefox kann ein Fokus in der Browser-UI das nicht verhindern, kein Problem der App. Zusätzlich Button „Befehle öffnen“ im Kopf als sichtbare, mausbedienbare Alternative (UI-SPEC) [ASSUMED: kein Browser kann `preventDefault` für Strg+K verweigern, nur Strg+T/N/W sind reserviert; Quelle: Trainingswissen].

### Pitfall 5: Dialog-in-Dialog und Live-Regionen
`#announcer` liegt außerhalb eines modalen Dialogs und ist dann `inert`; Ansagen aus Dialogen (Label gespeichert) können verschluckt werden. Für Dialoge eine lokale `role="status"`-Region im Dialog nutzen oder Ansage nach dem Schließen senden. In Label-Dialog: lokale Region.

### Pitfall 6: Name-Kollision der Radio-Gruppen
Siehe Pattern 8: Benutzermenü und Settings-Seite haben beide `name="theme"`/`"lang"`. Eigene `name`-Werte oder Menü-Gruppen auf Settings ausblenden.

### Pitfall 7: Zweite Erledigt-Spalte / keine Erledigt-Spalte
Ohne atomare Methode entstehen zwei Done-Spalten (Race zwischen Tabs). Außerdem: Löschen der Done-Spalte lässt das Board ohne Done-Spalte zurück; Kennzahl „erledigt“ ist dann 0, Karten sind nie „überfällig-ausgenommen“. Das ist erlaubt (Spec: Markierung entfernbar), Dashboard-Kachel „Erledigt“ zeigt dann Hinweis „Keine Erledigt-Spalte“ statt Link.

### Pitfall 8: Leere-Zustand-Texte hängen am Spaltenindex
`renderColumn` wählt `EMPTY_KEYS[index]` und `DOTS[index]`. Nach Umsortieren/Hinzufügen wechseln Texte der Spalte („Noch nichts in To do“ in einer umbenannten Spalte). Entscheidung: generischer Leere-Text (`board.empty.generic.heading/body`) für alle Spalten; die vier spezifischen Schlüssel bleiben im Wörterbuch ungenutzt oder werden entfernt (i18n-Paritätstest bleibt grün).

### Pitfall 9: WIP-Ansage-Schleife
Siehe Pattern 5, nur Flanke und nur nach Nutzeraktion (`!detail.remote`).

### Pitfall 10: Filter und Quick-Add / neue Karte
Neu angelegte Karte, die den aktiven Filter nicht erfüllt, verschwindet sofort (und `scrollIntoView` ins Leere). Nach Quick-Add bei aktivem Filter Ansage „Aufgabe angelegt, durch Filter ausgeblendet“ und Task-Dialog-Pfad ebenso; kein automatisches Zurücksetzen.

### Pitfall 11: Sticky Toolbar verdeckt Fokus (2.4.11)
Sticky Toolbar plus `scroll-padding-top` in `html`/Board-Container, E2E-Prüfung „fokussierte Karte liegt unterhalb der Toolbar“ (Bounding-Box-Vergleich).

### Pitfall 12: Kontrast der Label-Pillen auf Glas
axe prüft Glas nicht zuverlässig (a11y.spec Kommentar): Gate ist `npm run contrast`, Paare müssen im Manifest stehen (Phase-1-Konvention).

## Code Examples

### Greeting (DOM-frei)
```js
// Quelle: UI-SPEC Dashboard (Zeitfenster), eigene Implementierung
export function greetingKey(date = new Date()) {
  const h = date.getHours();
  return h >= 5 && h < 12 ? 'greeting.morning' : h >= 12 && h < 18 ? 'greeting.day' : 'greeting.evening';
}
```

### Shortcut-Gate
```js
// Quelle: WCAG 2.1.4, MDN KeyboardEvent.key
const EDITABLE = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="combobox"], [role="textbox"]';
export function shouldHandle(e, { enabled, overlayOpen }) {
  if (!enabled || overlayOpen || e.defaultPrevented || e.isComposing || e.repeat) return false;
  if (e.ctrlKey || e.altKey || e.metaKey) return false; // Shift bewusst erlaubt (/ und ? auf DE)
  return !e.target?.closest?.(EDITABLE);
}
```

### Combobox-Pfeiltasten
```js
// Quelle: WAI-ARIA APG Combobox (listbox popup) – Fokus bleibt im Input
input.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { move(+1); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { move(-1); e.preventDefault(); }
  else if (e.key === 'Enter' && active) { run(active); e.preventDefault(); }
});
function move(d) { active = options[(idx + d + options.length) % options.length];
  input.setAttribute('aria-activedescendant', active.id); /* aria-selected umsetzen, scrollIntoView({block:'nearest'}) */ }
```

### Playwright-Muster (vorhanden)
`guestBoard(page)` (Login als Gast, `/board`, wartet auf `.board:not([aria-busy="true"])`), `gotoClean`, `clearAll`, `cardOrder`, `columnIds` aus `test/e2e/helpers.js`. Projekt `edge` (msedge), `ALL_BROWSERS=1` für Firefox/WebKit.

## State of the Art

| Alt | Aktuell | Wirkung |
|-----|---------|---------|
| Eigener Fokus-Trap | `<dialog>.showModal()` | Fokusfalle nativ |
| Menü-Library | Popover API + `positionMenu` | Light-Dismiss nativ |
| `aria-owns`-Combobox 1.0 | ARIA 1.2 Combobox (Input trägt `role=combobox`) | Muster der Palette |

[CITED: w3.org/WAI/ARIA/apg/patterns/combobox, WCAG 2.1.4 Character Key Shortcuts]. Direkter Abruf in dieser Sitzung nicht erfolgt, daher Stand Trainingswissen (MEDIUM).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Ansagen aus modalem `<dialog>` heraus über `#announcer` (außerhalb) werden von Screenreadern teils verschluckt (`inert`) | Pattern 6, Pitfall 5 | Ansagen fehlen; Gegenmaßnahme (lokale Live-Region) ist ohnehin harmlos. MORNING-CHECK NVDA/VoiceOver |
| A2 | `preventDefault()` auf `keydown` Strg/Cmd+K verhindert in Chrome, Edge, Firefox, Safari die Browser-Aktion | Pitfall 4 | Palette öffnet nicht; Button-Alternative bleibt. Per `ALL_BROWSERS=1` prüfen |
| A3 | `?`/`/` liefern `e.key` korrekt auf DE-Layout (Shift+ß, Shift+7) | Pitfall 3 | Kürzel unbenutzbar auf bestimmten Layouts; manuell prüfen |
| A4 | „Diese Woche“ = rollierende 7 Tage ab heute | Pattern 1 | Nutzererwartung Kalenderwoche; Textlabel „Nächste 7 Tage“ wäre ehrlicher, UI-SPEC sagt „Diese Woche“ |
| A5 | Dichte-Key bleibt `join.density` statt `density` | Pattern 8 | UI-SPEC-Wortlaut weicht ab; funktional besser |
| A6 | Label-Schema-Farbnamen bleiben, Anzeigenamen per i18n, „Braun“ wird nicht ergänzt | Pattern 10 | Optik weicht von UI-SPEC-Liste ab; Schemaänderung wäre Migration |

## Open Questions (RESOLVED)

1. **Label-Palette: Schema (`cyan, teal, green, amber, orange, red, pink, violet, blue, slate`) vs. UI-SPEC (Blau, Türkis, Grün, Gelb, Orange, Rot, Rosa, Violett, Grau, Braun)?**
   - RESOLVED: Schema bleibt (kein Migrationsaufwand, Seed und Default-Labels nutzen es). Anzeigenamen: cyan=Cyan, teal=Türkis, green=Grün, amber=Gelb, orange=Orange, red=Rot, pink=Rosa, violet=Violett, blue=Blau, slate=Grau. Braun entfällt (10 Farben bleiben).
2. **Wohin mit Dichte und Kürzel-Pref?**
   - RESOLVED: localStorage (`join.density`, `join.shortcuts`), gerätebezogen; `meta` bleibt für kontobezogene Daten. Phase 7 (Export) darf sie ignorieren.
3. **Wie erfüllt die Palette „Task suchen und öffnen“ ohne Repository-Boot auf anderen Seiten?**
   - RESOLVED: Lazy `openRepository(account.id)` beim ersten Öffnen, Cache `tasks+columns` einmal je Öffnung; Treffer navigieren auf `/board?task=<id>`.
4. **`n` und `/` außerhalb des Boards?**
   - RESOLVED: `n` → Task-Dialog auf Board, sonst Navigation `/board?new=1`; `/` auf Board Suchfeld fokussieren, sonst Navigation `/board?focus=search` (Board liest den Parameter, fokussiert und entfernt ihn per `replaceState`).
5. **Filter und Drag?**
   - RESOLVED: erlaubt; Nachbar-IDs aus sichtbaren Karten, siehe Pitfall 2.
6. **Trefferzähler pro Spalte bei aktivem Filter?**
   - RESOLVED: Zähler-Chip zeigt sichtbare Treffer, visuell verborgener Zusatz „von {total}“; leere Spalte zeigt „Keine Treffer in dieser Spalte“ als Platzhalter-`li`.
7. **Eindeutigkeit des Label-Namens?**
   - RESOLVED: UI-seitig (case-insensitiv, NFD-normalisiert), Repository bleibt unverändert; Mehrtab-Race akzeptiert (Einzelnutzer, weiches Risiko).
8. **Muss die „Erledigt“-Kennzahl archivierte Tasks zählen?**
   - RESOLVED: Nein, nur aktive (nicht archivierte) Tasks in Done-Spalten; „Gesamt“ ebenso aktiv.
9. **Spalten-Drag?**
   - RESOLVED: Nein (UI-SPEC), Menü Links/Rechts ist die 2.5.7-konforme Bedienung.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | Unit-Tests, Dev-Server | ✓ | ≥ 24 (engines) | — |
| Playwright 1.66.1 + msedge | E2E | ✓ (Phase 5 lief 360 Tests) | 1.66.1 | Chromium |
| Firefox/WebKit | Cross-Browser-Kürzel | optional (`ALL_BROWSERS=1`) | — | MORNING-CHECK |
| Screenreader (NVDA/VO) | Palette-/Combobox-Ansagen | ✗ im Nachtlauf | — | MORNING-CHECKS-Eintrag |

Keine fehlenden blockierenden Abhängigkeiten.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (Unit, Node ≥ 24) + `@playwright/test` 1.66.1 + `@axe-core/playwright` 4.14.1 |
| Config file | `playwright.config.js` (testDir `test/e2e`, webServer `scripts/serve.mjs`, Port 4173); Unit-Glob `test/unit/**/*.test.mjs` |
| Quick run command | `npm run test:fast` (Lint, Kontrast, Deps, Unit) bzw. `node --test test/unit/<datei>.test.mjs` |
| Full suite command | `npm test` (fast + 360+ E2E, ca. 6 min) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SUM-01 | Greeting nach Tageszeit, Name | unit + e2e | `node --test test/unit/dashboard-stats.test.mjs` / `npx playwright test test/e2e/dashboard.spec.js` | ❌ Wave 0 |
| SUM-02 | Kennzahlen, Done per Flag, archivierte ausgenommen | unit | `node --test test/unit/dashboard-stats.test.mjs` | ❌ Wave 0 |
| SUM-03 | Kachel-Links, Board wendet Filter an | e2e | `npx playwright test test/e2e/dashboard.spec.js` | ❌ Wave 0 |
| CUS-01 | Spalten umbenennen/hinzufügen/verschieben/löschen, Tasks bleiben | e2e + unit (Repo) | `npx playwright test test/e2e/columns.spec.js` | ❌ Wave 0 |
| CUS-02 | genau eine Done-Spalte, atomar | unit | `node --test test/unit/repository-memory.test.mjs` | ✅ erweitern |
| CUS-03 | WIP-Zustand, Badge, Ansage, keine Blockade | unit + e2e | `node --test test/unit/wip-logic.test.mjs` | ❌ Wave 0 |
| CUS-04 | Label CRUD, Palette, Duplikat, Kontrast | unit + e2e + Gate | `npm run contrast`; `npx playwright test test/e2e/labels.spec.js` | ❌ Wave 0 (Gate ✅ erweitern) |
| FLT-01 | Suche normalisiert (Umlaute, Groß/Klein) | unit | `node --test test/unit/filter.test.mjs` | ❌ Wave 0 |
| FLT-02 | Kombination UND/ODER, Fälligkeit | unit + e2e | `node --test test/unit/filter.test.mjs` | ❌ Wave 0 |
| FLT-03 | Trefferansage, URL-Roundtrip, popstate | unit + e2e | `npx playwright test test/e2e/filter.spec.js` | ❌ Wave 0 |
| CMD-01 | Strg+K öffnet, Aktionen laufen | e2e | `npx playwright test test/e2e/palette.spec.js` | ❌ Wave 0 |
| CMD-02 | Combobox-ARIA, Pfeile/Enter/Esc, activedescendant | e2e + unit (fuzzy) | `node --test test/unit/fuzzy.test.mjs` | ❌ Wave 0 |
| CMD-03 | Kürzel-Gate, Abschalten, Hilfe-Dialog | unit + e2e | `node --test test/unit/shortcuts.test.mjs` | ❌ Wave 0 |

Zusätzlich: axe-Scans (`wcag2a/aa/21aa/22aa`) für `/dashboard`, `/settings`, Board mit Toolbar, offener Palette, Labels-Dialog, Spalten-Dialog in beiden Themes (Muster `a11y.spec.js`, aber Seiten per Gast-Login statt Styleguide). Touch-/Zielgröße: Boundingbox ≥ 24 px (2.5.8) bei Toolbar-Chips, Farbfeldern, Menü-Einträgen. Layout bei 320 px ohne horizontalen Scroll (`layout.spec.js` um `/dashboard`, `/settings`, Board-Toolbar erweitern). Reduced-Motion/forced-colors: bestehende Specs um neue Komponenten ergänzen. INP-Probe: bei 200 Tasks Filter tippen (E2E mit `PerformanceObserver` Typ `event` ≤ 200 ms, Seed 200 Tasks per `repo`-Skript im Test) als weiche Messung, harte Prüfung in Phase 7.

### Sampling Rate
- **Per task commit:** `node --test test/unit/<geändertes Modul>.test.mjs` plus `npm run lint`
- **Per wave merge:** `npm run test:fast` plus betroffene E2E-Specs
- **Phase gate:** `npm test` vollständig grün vor `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `test/unit/filter.test.mjs`, `fuzzy.test.mjs`, `dashboard-stats.test.mjs`, `shortcuts.test.mjs`, `wip-logic.test.mjs`
- [ ] `test/e2e/dashboard.spec.js`, `columns.spec.js`, `labels.spec.js`, `filter.spec.js`, `palette.spec.js`, `settings.spec.js`
- [ ] `test/unit/repository-memory.test.mjs` erweitert um `setDoneColumn`
- [ ] `tools/contrast-pairs.mjs` um 10 Label-Farben erweitert (Gate rot, bis Tokens stehen)
- [ ] Bestehende Tests anpassen: `theme-init.test.mjs` (Dichte), `board.spec.js` density, `icons.spec.js`/`svg-safety.test.mjs` (neue Icons), `shell-markup.test.mjs`/`html-rules.test.mjs` (neue HTML-Seiten-Inhalte), E2E mit Chip-Text der Karten (`chip data-tone neutral` → `label-pill`)

## Security Domain

Das Projekt hat keinen Server in v1. ASVS Level 1 bezieht sich auf Client-seitige Angriffsfläche (XSS, Eingabe, Konfiguration).

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | nein (Phase 3) | Konto-Gate bleibt; Palette/Dashboard nur nach `bootPage` mit `guard:'protected'` |
| V3 Session Management | nein | unverändert |
| V4 Access Control | ja (gering) | Repository pro Konto (`openRepository(account.id)`); Filter/Query greifen nur auf eigenes Repo |
| V5 Input Validation | ja | Whitelist für Query-Parameter (`priority`, `due`, UUID-Prüfung `isUuid`), Schema-Validierung für Spaltentitel/Labelname/Farbe/WIP, `maxlength` |
| V6 Cryptography | nein | keine neue Krypto |
| V7/V8 Daten | ja (gering) | Nur UI-Präferenzen in localStorage (keine personenbezogenen Daten) |
| V14 Konfiguration | ja | CSP `default-src 'self'; style-src 'self'` bleibt: keine Inline-Styles/Skripte, Farben per `data-color` und Token-CSS |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| XSS über Titel/Label-Name/Spaltenname in Dashboard, Palette, Filter-Chips, Toasts | Tampering | Nur `h()`/`textContent`, ESLint verbietet HTML-Sinks, `i18n`-Wörterbuch ohne HTML (Test vorhanden) |
| Reflektierte Query-Parameter (`?q=<script>`) | Tampering | Wert nur in `input.value`/`textContent`, nie als HTML; Länge begrenzen (z. B. 100); ungültige Enum/UUID verwerfen |
| Selektor-Injection über `column`/`label` in `querySelector` | Tampering | Vorher `isUuid` prüfen oder per `dataset`-Vergleich finden |
| Offener Redirect/Navigation durch Palette | Spoofing | Ziele nur aus fester Whitelist interner Pfade; Task-Treffer `/board?task=<uuid>` |
| Ungültige Farbe → CSS-Injection | Tampering | `color` per Schema-`oneOf(LABEL_COLORS)`; im DOM nur `data-color` |
| DoS durch riesige Suche/Filter | Denial | Suchtext max. 100 Zeichen, Palette zeigt max. 8 Task-Treffer, ≤ 200 Tasks linear |
| History-API-Missbrauch | Tampering | nur `replaceState/pushState` mit Same-Origin-Relativpfad |

## Sources

### Primary (HIGH confidence)
- Codebasis direkt gelesen: `src/data/repository.js`, `schema.js`, `defaults.js`; `src/board/controller.js`, `render.js`, `due.js`, `move-logic.js`; `src/app/boot-page.js`, `prefs.js`, `shell.js`, `default-labels.js`; `src/ui/*`; `src/boot/theme-init.js`; `board.html`, `dashboard.html`, `settings.html`; `test/e2e/helpers.js`, `a11y.spec.js`, `playwright.config.js`; `package.json`, `eslint.config.js`
- `.planning/phases/06-bersicht-erweiterungen/06-CONTEXT.md`, `06-UI-SPEC.md`, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `05-VERIFICATION.md`, `./CLAUDE.md`

### Secondary (MEDIUM confidence)
- WAI-ARIA APG Combobox-Muster, WCAG 2.2 SC 2.1.4/2.5.7/2.5.8/2.4.11/4.1.3 (Trainingswissen, nicht in dieser Sitzung abgerufen)

### Tertiary (LOW confidence)
- Browser-Verhalten Strg+K, Screenreader-Verhalten bei Live-Regionen hinter modalem Dialog (A1, A2): manuell bestätigen

## Project Constraints (from CLAUDE.md)
- Tech-Stack: Vanilla HTML/CSS/JS (ES-Module), keine Laufzeit-Abhängigkeiten, kein Build für v1; `npm run deps` überwacht das.
- A11y: WCAG 2.2 AA/BITV: Kontraste, Fokus sichtbar und nicht verdeckt, Tastatur inkl. Drag-Alternative (2.5.7), Ziele ≥ 24 px (2.5.8), Screenreader-Ansagen, `prefers-reduced-motion`.
- Datenschutz/DSGVO: keine Drittanbieter-Requests (Netzwerk-Test `network.spec.js`), Fonts/Assets selbst gehostet, keine Cookies, Datensparsamkeit.
- i18n: DE/EN eigene Lösung, `de.js`/`en.js` identische Schlüsselmengen und Platzhalter (Test vorhanden); `<html lang>` pflegen.
- Neue Icons einzeln ins handgepflegte Sprite (`public/icons/icons.svg`) kopieren (Lucide ISC); fehlend: `search`, `command`, `tag`, `gauge`, `arrow-left`, `arrow-right`, `keyboard` (vorhanden: `x`, `pencil`, `settings`, `trash-2`, `plus`, `check`, `triangle-alert`, `layout-dashboard`).
- GSD-Workflow: Änderungen nur über GSD-Befehle; Ausgaben an Nutzer auf Deutsch; Nachtlauf: nicht fragen, Handprüfungen in `.planning/MORNING-CHECKS.md` sammeln, nie pushen.
- Code-Stil: JSDoc plus `// @ts-check`, Funktionen kurz (alte 14-Zeilen-Richtlinie als Warnung), DOM-freie Logik in eigenen Modulen für `node:test`.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH (keine neuen Pakete, Codebasis gelesen)
- Architecture: HIGH (Repository-Fähigkeiten und Board-Struktur verifiziert)
- Pitfalls: MEDIUM-HIGH (Ereignisflut, DnD-Geometrie, Layout-Shift-Tasten aus Code und Tastatur-Wissen abgeleitet; Screenreader-Aspekte MEDIUM)

**Research date:** 2026-12-23
**Valid until:** 2027-01-22 (stabil, Vanilla)
