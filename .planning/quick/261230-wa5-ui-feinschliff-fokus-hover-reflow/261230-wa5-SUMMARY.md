---
phase: quick-261230-wa5
plan: 01
subsystem: ui
tags: [a11y, fokus, hover, dialoge, reflow]
requirements: [QUICK-261230-wa5]
completed: 2026-12-31
---

# Quick 261230-wa5: UI-Feinschliff (Fokus, Schließen-X, Hover, Reflow) Summary

Kein Fokus auf der h1 beim Seitenaufruf, Schließen-X in Kontakt- und Spalten-Dialogen, einheitliches Hover, Cursor und Active samt Kalender-Icon, und die drei Reflow-Befunde aus dem UI-Review 14 sind geschlossen.

## Ursache des Fokusrahmens

`initNavFocus()` in `src/app/shell.js` merkte sich einen Klick in der App-Navigation in `sessionStorage['join.nav']` und fokussierte auf der nächsten Seite `main h1`. Die h1 trägt `tabindex="-1"`, deshalb griff die Basisregel `:focus-visible`. Ein Reload fokussierte nicht, daher der Eindruck "nur nach Klick". Funktion, Aufruf in `boot-page.js` und `NAV_KEY` sind entfernt. `autofocus` steht nur in Dialogen (settings.html, account-delete-server.js), nicht auf den Seiten selbst.

## Geänderte Stellen

- Fokus: `src/app/shell.js`, `src/app/boot-page.js`, `src/app/auth/session.js`, `styles/20-base.css`
- Dialoge: `contacts.html`, `src/app/contacts/controller.js`, `src/board/columns.js`, `styles/components/board.css`
- Hover: `styles/20-base.css`, `styles/legal.css`, `styles/components/{board,button,contacts,field,labels,menu,nav,palette,segmented,settings,shell,task-dialog,toolbar}.css`, `tools/contrast-pairs.mjs`
- Reflow: `styles/components/{settings,dialog,task-dialog,chip}.css`
- Tests: `test/e2e/{hover-focus,reflow-320}.spec.js` (neu), `test/e2e/{shell,keyboard-flow,contacts,columns,archive}.spec.js`, `test/e2e-server/{conflict,hardening-ui}.spec.js`, `test/unit/{css-rules,budget}.test.mjs`

## Hover-, Fokus- und Cursor-Audit

| Seite/Komponente | Selektor | Befund | Korrektur |
|---|---|---|---|
| Alle Seiten, Textlinks | `a` | keine Hover-Rückmeldung | Unterstreichung 2 px |
| Auswahlfelder | Checkbox, Radio, `select`, `summary`, Datei-Feld und Labels | Cursor fehlte | `cursor: pointer`, deaktiviert `not-allowed` |
| Knöpfe | `.btn` (auch `label.btn`, z. B. Anhang) | Cursor fehlte bei Label-Knöpfen | `cursor: pointer` |
| Knöpfe | secondary, ghost | Hover ungeschützt | in `(hover: hover)`, `:active` mit zwei Ebenen |
| Knöpfe | primary, danger | nur Bewegung bzw. nichts | Hover eine Ebene (Primär behält den Verlauf), `:active` zwei |
| Knöpfe | deaktiviert | Hover und Anheben wirkten | ausgenommen |
| Sidebar | `.nav-item` | Hover ungeschützt | in `(hover: hover)` |
| Bottom-Nav | `.bottom-item` | kein Hover | Fläche und Textfarbe |
| Menüs | `.menu-item` | Hover ungeschützt, deaktiviert ohne Cursor | getrennt von `:focus-visible`, `not-allowed` |
| Segmented (Theme, Sprache) | `.segmented-option` | ungeschützt, ohne Cursor | geschützt, `pointer` |
| Rechtsfuß | `.legal-foot a` | ungeschützt | geschützt, `aria-current` bleibt |
| Board-Karte | `.card-task` | Hover nur mit Bewegung | Rahmen auch bei reduzierter Bewegung |
| Toolbar | `.filter-chip` / `.filter-option` | kein Hover / ungeschützt | ergänzt / geschützt |
| Kontakte | `.contact-row` | kein Hover | Fläche, ausgewählte Zeile bleibt |
| Command Palette | `.palette-option` | kein Hover | Fläche, Auswahl gewinnt |
| Aufgaben-Dialog | `.choice-card`, `.choice-row`, `.choice-chip`, Subtask-Label, `.thumb` | kein Hover | Ebene bzw. Rahmen in `--accent` |
| Datumsfeld | `::-webkit-calendar-picker-indicator` | ungestaltet | 24×24 px, Cursor, Hover, Übergang, Forced Colors |
| Import | `::file-selector-button` | ungestaltet | Rahmen, Cursor, Hover, Forced Colors |
| Labels | `.label-swatch` | kein Hover | Ebene |
| Einstellungen, Sync | `input[role="switch"]` | kein Hover | Ring aus `--hover` |
| Hilfe, Rechtsseiten | `summary` | kein Hover | Fläche |
| Hilfe, Rechtsseiten | `.legal-brand` (Logo-Link) | kein Hover (`text-decoration: none` hebelt die Link-Regel aus), Fund der Verifikation | Fläche `var(--hover)` in `(hover: hover)`, Nachtrag Orchestrator `6e22438` |
| Ohne Änderung | `.stat-tile`, `.card` | bereits geschützt | keine |

Fokus: Keine Komponente unterdrückt den `:focus-visible`-Ring interaktiver Elemente, es war nichts zu korrigieren. Das Kalender-Icon ist als Pseudo-Element nicht fokussierbar, den Fokus zeigt das Feld.

## Dialoge mit und ohne Schließen-X

Neu mit X: Kontakt anlegen/bearbeiten, Spalte umbenennen, WIP-Limit, Spalte löschen.
Schon mit X: Aufgabe, Archiv, Labels, Kontakt-Löschkonflikt, Konto löschen (Server), Import, Alle Daten löschen, Konto löschen.

| Ohne X, unverändert | Begründung |
|---|---|
| Lightbox | sichtbarer Knopf "Schließen" mit Icon |
| Command Palette | Combobox, schließt mit Esc |
| Kürzel-Hilfe | Knopf "Schließen" im Fuß, kein Formular |
| Label-Löschbestätigung | reine Ja/Nein-Frage, "Behalten" als sicherer Standard, Esc |

## Entscheidungen

- E-01: `initNavFocus()` und `NAV_KEY` entfernt. Das hebt NAV-02 auf.
- E-02: `:where(h1, h2, h3, h4, main, section, .empty-state)[tabindex="-1"]:focus` ohne Rahmen. `.error-summary` behält ihn bewusst (Links, wichtigster Orientierungspunkt). Keine Komponentenregel gibt Überschriften einen eigenen Ring.
- E-03: Kontakt-X mit `data-action="close-contact"`, Rückfrage nur bei Änderungen, direkt unter dem Dialogkopf. `askDiscard()` im Aufgaben-Dialog bleibt bei `form.prepend`.
- E-04: Spalten-Dialoge schließen per X wie "Abbrechen". Server-Hinweise stehen jetzt hinter dem Kopf, der Abstand bleibt 16 px.
- E-05: Hover nur in `(hover: hover)`, Styleguide-Demos außerhalb. Menü, Nav und Kontaktzeile bekommen keine eigene `:active`-Regel.
- E-06: Label-Konflikt statisch per DOM-Nachbau abgesichert, im Servermodus zusätzlich echt in `hardening-ui.spec.js`.
- E-07 (angepasst): Bereich `400px < width <= 480px` statt `max-width: 480px`; ausgeblendet werden die Icons von Bearbeiten, Verschieben und Archivieren. Ohne das Archiv-Icon reichte der Platz nicht (96 statt 87 px). Die Knöpfe zu reinen Icon-Knöpfen zu machen war nicht nötig.
- E-08 (mit Orchestrator-Korrektur): Primär-Hover `--hover` über dem Verlauf, `:active` zwei Ebenen. Kein Verzicht nötig, das Kontrast-Gate hält für alle Varianten.
- E-09: Kalender-Hover über `input:hover::-webkit-calendar-picker-indicator`, weil Edge `:hover` direkt am Pseudo-Element nicht anwendet. Die Fläche reagiert also beim Hover über dem ganzen Feld.

## Abweichungen vom Plan

1. [Rule 1] Kalender-Hover direkt am Pseudo-Element wirkungslos, auf Hover über das Feld umgestellt (E-09), per E2E abgesichert.
2. [Rule 1] Task-Fuß-Regel aus E-07 reichte nicht, angepasst.
3. [Rule 2] `tools/contrast-pairs.mjs` um die Hover- und Active-Ebenen erweitert (734 auf 802 Prüfungen), da das Gate sie sonst nicht gemessen hätte.
4. [Rule 3] `server/node_modules` fehlte im Worktree. Aus dem Hauptcheckout kopiert (gleiches Lockfile, nichts installiert), am Ende entfernt.
5. [Rule 1] Befund B2 hatte einen zweiten Teil: Label-Zeile und Label-Auswahl liefen auch ohne Hinweis über (370 bzw. 402 px). `.label-pill` bricht jetzt um (`chip.css`), mit Tests statisch und im Servermodus.
6. Die Verify-Befehle des Plans nennen den Hauptcheckout; alles lief im Worktree.

## Budget-Messwerte (B gzip, CRLF)

| Seite | JS | CSS | CSS-Budget |
|---|---|---|---|
| board | 140141 | 26513 | 27 KB (vorher 25) |
| contacts | 77555 | 26513 | 26 KB, Reserve 111 B |
| dashboard | 62495 | 26513 | 27 KB (vorher 25) |
| index | 17581 | 26513 | 27 KB (vorher 25) |
| login | 62474 | 26513 | 27 KB (vorher 25) |
| settings | 60055 | 27516 | 27 KB, Reserve 132 B |
| signup | 64914 | 26513 | 27 KB (vorher 25) |

## Testergebnisse

Endstand:

| Gate | Ergebnis |
|---|---|
| lint, deps | grün |
| Kontrast | 802 Prüfungen, alle AA |
| Unit | 790/790 |
| Server-Tests (in `test:fast`) | 487/487 |
| Statische E2E, komplett (2 Worker) | 618/618, 22,9 min |
| Statische E2E nach der Label-Änderung (betroffene Specs) | 111/111 |
| Server-E2E, komplett (1 Worker laut Konfiguration) | 371/371, 16,4 min |
| Release und `release.test.mjs` | 173 Dateien, 1040,6 kB; 9/9 |

Die volle statische Suite lief vor der letzten CSS-Zeile (`.label-pill`) und vor dem neuen Label-Reflow-Test; danach liefen die betroffenen Specs, Unit, Budget, Release und die volle Server-Suite erneut. `test:fast` lief ebenfalls davor; lint, Kontrast und Unit wurden wiederholt.

Zwischenläufe: Die Server-Suite lief zuerst mit `--workers=2` wie im Plan (365 grün, 1 Fehler durch den zweiten Teil von B2, 5 nicht ausgeführt), der Endlauf mit dem konfigurierten einen Worker. Ein a11y-Fall (Spalte-löschen-Dialog) brach in einem Teillauf beim Setup mit `ERR_ABORTED` ab und war im Wiederholungsversuch und im Komplettlauf grün.

## Offene manuelle Prüfungen

Siehe Abschnitt "Quick 261230-wa5" in `.planning/MORNING-CHECKS.md`. Die drei Einträge aus dem UI-Review 14 sind dort abgehakt.

## Known Stubs

Keine.

## Commits

- 7f6bd19: fix(261230-wa5): kein h1-Fokus beim Seitenstart, Schließen-X in Kontakt- und Spalten-Dialogen
- 11cb141: style(261230-wa5): einheitliches Hover, Cursor und Fokus, Kalender-Icon gestaltet
- 4232353: fix(261230-wa5): Reflow bei 320 px und Task-Fuß bis 480 px, Budgets und Abnahme
- 3875da3: chore: Quick-Task-Worktree 261230-wa5 zusammenführen (Konflikt in MORNING-CHECKS.md mit Quick 261230-vz8: beide Abschnitte übernommen)
- 6e22438: style(261230-wa5): Hover-Fläche für den Logo-Link auf Hilfe- und Rechtsseiten (Lücke aus der Verifikation)

## Nachtrag Orchestrator (nach Merge auf main, 2026-12-31)

| Gate | Ergebnis |
|---|---|
| Statische E2E komplett auf gemergtem main (inkl. Änderungen aus 261230-vz8), 2 Worker | 619/619, 15,6 min |
| Nach dem `.legal-brand`-Fix: `hover-focus.spec.js` + `legal.spec.js` | 22/22 |
| `npm run test:fast` (Lint, Kontrast 802 AA, deps, Unit 796/796, Server 178/178; DB-Tests ohne Test-Postgres übersprungen) | grün |
| `npm run release` + `release.test.mjs` | 173 Dateien, 1037,0 kB; 9/9 |

Server-E2E nicht erneut ausgeführt: der Nachtrag betrifft nur `styles/legal.css` (statische Seiten).

Nicht gepusht. STATE.md, ROADMAP.md, `.github/**` und `docs/deploy-allinkl.md` sind unverändert.

## Self-Check: PASSED

Neue Specs und SUMMARY vorhanden, alle drei Commits in der Historie, keine Dateilöschungen.
