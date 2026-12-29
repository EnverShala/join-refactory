---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 10
subsystem: ui
tags: [css, dialog, a11y, wcag-2411, e2e, mobile]

requires:
  - phase: 13
    provides: "13-03: --dialog-foot-h, --notice-h, --notice-shift"
provides:
  - statischer Dialog-Hinweis auf kleinen Viewports, kompakte deckende Dialogfüße
  - Icon-Variante von Löschen (und Archivieren) im Task-Fuß unter 400 px
  - test/e2e-server/dialog-small.spec.js (Abnahme der Überträge a und b)
affects: [13-12]

tech-stack:
  added: []
  patterns: [Fuß-Buttons nur über .dialog-footer > .btn selektieren (Toast-Region liegt im Fuß)]

key-files:
  created: [test/e2e-server/dialog-small.spec.js]
  modified: [styles/components/dialog.css, styles/components/task-dialog.css, styles/components/button.css, styles/components/settings.css, src/task/dialog.js, src/task/form.js]

key-decisions:
  - "Bei vier Aktionen (Erledigt-Spalte) wird unter 400 px auch Archivieren ein Icon-Button; Bearbeiten und Verschieben behalten den Text und verlieren dort das dekorative Icon"
  - "Deckende Fuß-Form liegt vollständig in .dialog-footer (dialog.css); .task-footer behält nur margin-block-start: auto"

requirements-completed: [SYNC-02, ACC-07]

duration: ca. 30min
completed: 2026-12-29
---

# Phase 13 Plan 10: Dialoge auf kleinen Viewports Summary

**Auf kleinen Viewports steht der Dialog-Hinweis im Fluss, der Dialogfuß ist deckend und höchstens 72 px hoch, und ein Fremd-Hinweis verschiebt das fokussierte Feld um höchstens 4 px (per E2E abgenommen).**

## Performance

- **Duration:** ca. 30 min (davon der größte Teil Testläufe)
- **Completed:** 2026-12-29
- **Tasks:** 2
- **Files modified:** 7

## Task Commits

1. **Task 1:** `122bbe5` (feat) Dialog-CSS und Lösch-Icon-Button
2. **Task 2:** `d825b13` (fix) Überlauf bei 320 px, `89c79ef` (test) `dialog-small.spec.js`

## Verifikation

- `dialog-small.spec.js`: 9/9 bestanden (320×568, 375×667, 1280×720).
- `conflict.spec.js` und `move-conflict.spec.js` (Server-E2E): 30/30 bestanden.
- Statische Specs `task-dialog`, `server-notices`, `contacts`, `layout`, `attachments`, `draft-restore`: 57/57.
- Statische Specs `forced-colors`, `archive`, `move-menu`, `keyboard-flow`, `settings-daten`, `columns`, `labels`: 49/49.
- `a11y.spec.js`: 225/225.
- Unit-Tests 755/755, `npm run lint` ohne Befund, `npm run contrast` 734 Prüfungen AA.
- Die volle E2E-Suite wurde nicht gefahren (Aufgabe des Orchestrators).

## Budgets

Keine Anhebung, `test/unit/budget.test.mjs` blieb unverändert. Messwerte B gzip mit CRLF-Checkout:

| Seite | JS | Grenze JS | CSS | Grenze CSS |
|---|---|---|---|---|
| board.html | 139998 | 141312 | 24467 | 25600 |
| settings.html | 61430 | 61440 | 25119 | 25600 |

**Achtung für Folgepläne:** `settings.html` hat beim JS nur noch 10 B Reserve. Die nächste Ergänzung dort braucht eine Budgetanhebung.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Lösch-Button im Bearbeiten-Modus liegt in `src/task/form.js`**
- **Found during:** Task 1
- **Issue:** Der Plan nennt nur `src/task/dialog.js` (Ansichtsmodus). Der Fuß mit drei Buttons im Bearbeiten-Modus entsteht in `form.js`.
- **Fix:** `task-delete-label` an beiden Stellen gesetzt.
- **Commit:** `122bbe5`

**2. [Rule 1 - Bug] 62 px horizontaler Überlauf im Task-Dialog bei 320 px**
- **Found during:** Task 2
- **Issue:** Die Eigenbreite der Unteraufgaben-Eingabe weitete die Grid-Spalte von `.task-fieldset` auf.
- **Fix:** `grid-template-columns: minmax(0, 1fr)` und `min-inline-size: 0` für die Eingabe.
- **Files modified:** styles/components/task-dialog.css
- **Commit:** `d825b13`

**3. [Rule 1 - Bug] Vier Fuß-Aktionen passten nicht in die kompakte Zeile**
- **Found during:** Task 2
- **Issue:** In der Erledigt-Spalte hat die Ansicht vier Buttons; die Beschriftungen liefen über. Die UI-SPEC kennt nur den Fall mit drei Buttons.
- **Fix:** Siehe key-decisions. Der Text "Archivieren" bleibt visuell verborgen der zugängliche Name.
- **Files modified:** styles/components/task-dialog.css, src/task/dialog.js
- **Commit:** `d825b13`

### Sonstiges

- Der Import-Dialog ist im Server-Modus noch ausgeblendet. Wie im Plan vorgesehen prüft die Spec nur Task- und Kontakt-Dialog (Kommentar in der Spec). Sobald er sichtbar ist (Folgeplan), lohnt die Ergänzung.
- Der Worktree stand beim Start hinter der vorgegebenen Basis und wurde per `git reset --hard bf134c2` (vorgesehener Startschritt, Arbeitsbaum sauber) vorgezogen.

## Offen

- Manuelle Sichtprüfung auf einem echten Telefon (Fuß mit Safe-Area, Bildschirmtastatur).

## Self-Check: PASSED

`test/e2e-server/dialog-small.spec.js` vorhanden; Commits `122bbe5`, `d825b13`, `89c79ef` im Log.
