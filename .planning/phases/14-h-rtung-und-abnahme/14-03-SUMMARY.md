---
phase: 14-h-rtung-und-abnahme
plan: 03
subsystem: i18n
tags: [i18n, acc-07, node-test]

requires:
  - phase: 14-h-rtung-und-abnahme
    provides: "14-UI-SPEC, Copywriting Contract"
provides:
  - "i18n-Schlüssel der Phase 14 in DE und EN für die Pläne 14-13 bis 14-16"
  - "Test gegen unübersetzte EN-Werte mit Ausnahmeliste"
affects: [14-13, 14-14, 14-15, 14-16, 14-22]

tech-stack:
  added: []
  patterns: ["DE/EN-Gleichheit nur über SAME_IN_BOTH oder die Präfixe lang. und sg."]

key-files:
  created: []
  modified:
    - src/i18n/de.js
    - src/i18n/en.js
    - test/unit/i18n.test.mjs
    - test/e2e-server/conflict.spec.js

key-decisions:
  - "Budget wird in 14-03 nicht angehoben; Plan 14-02 (gleiche Welle) entlastet den Startgraphen (D-11)."
  - "expectConflictNotice behandelt Platzhalter als beliebigen Wert."

requirements-completed: [ACC-07]

duration: ca. 10min
completed: 2026-12-30
---

# Phase 14 Plan 03: i18n-Schlüssel und Übersetzungsnachweis Summary

**Alle Phase-14-Texte liegen in DE und EN vor, und ein Unit-Test schlägt bei unübersetzten EN-Werten oder toten Ausnahmen fehl.**

## Performance

- **Dauer:** ca. 10 Minuten
- **Abgeschlossen:** 2026-12-30
- **Tasks:** 2 von 2
- **Geänderte Dateien:** 4

## Accomplishments

- `server.conflict.label` (mit `{name}`) und `data.server.import.error.duplicate` (24-Stunden-Fenster) nach 14-UI-SPEC geändert.
- Sechs neue Schlüssel an gleicher Position in beiden Wörterbüchern angelegt.
- Neuer Test mit `SAME_IN_BOTH` (20 Schlüssel) und `SAME_PREFIXES` (`lang.`, `sg.`), zusammen die 32 heute identischen Werte. Jeder ist ein gleichlautendes Wort oder ein Eigenname, kein EN-Text musste korrigiert werden.
- Gegenprobe: `column.dialog.cancel` in `en.js` testweise auf „Abbrechen“ gesetzt, der Test wurde rot (`nicht uebersetzt: column.dialog.cancel`). Danach zurückgesetzt, wieder 14/14 grün.

## Task Commits

1. **Task 1: Schlüssel in DE und EN** - `56c1525` (feat)
2. **Task 2: Test gegen unübersetzte Texte** - `6c37168` (test)
3. **Folgeanpassung Konflikt-E2E** - `6c50a22` (fix)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Konflikt-E2E verglich mit dem rohen Wörterbuchtext**
- **Gefunden bei:** Task 1
- **Problem:** `test/e2e-server/conflict.spec.js` prüfte `toContainText(de['server.conflict.label'])`. Der Text enthält jetzt `{name}` wörtlich, die Prüfung wäre auch nach 14-15 rot.
- **Fix:** Helfer `textPattern` lässt Platzhalter offen. Kein Plan der Phase führt diese Änderung auf.
- **Verifikation:** Muster per Node gegen alle `server.conflict.*`-Texte geprüft (leerer und gefüllter Name), eslint grün. Der E2E-Lauf selbst wurde nicht ausgeführt (Plan ohne Playwright).
- **Commit:** `6c50a22`

### Abweichung bei einem Abnahmekriterium

Der `grep -c` aus Task 1 ergibt 5 statt 6 je Datei: Sein Muster `import.error.attachmentSize'` erwartet ein einfaches Anführungszeichen, der Import-Block verwendet doppelte. Der Dateistil wurde beibehalten, alle sechs Schlüssel sind vorhanden.

## Issues Encountered

**Zwei rote Budget-Tests im Worktree (erwartet, nicht behoben).** `npm`-Unit-Lauf: 766 Tests, 764 grün, 2 rot.

| Seite | JS gzip | Budget | Überschreitung |
|-------|---------|--------|----------------|
| contacts.html | 78036 B | 77824 B | 212 B |
| settings.html | 61501 B | 61440 B | 61 B |

Ursache sind die neuen Wörterbuchtexte. Plan 14-02 nimmt `memory-engine.js` (laut RESEARCH 1880 B gzip) aus dem Startgraphen. Rechnerisch bleiben nach dem Zusammenführen rund 1,6 KB Reserve auf contacts.html und 1,8 KB auf settings.html. Gemessen ist das erst nach dem Merge.

## Übergangszustand

Bis Plan 14-15 übergibt `src/board/labels-dialog.js` keinen Namen, der Label-Konflikthinweis zeigt daher leere Anführungszeichen („“). Laut Plan hingenommen.

## Known Stubs

Keine. Die neuen Schlüssel werden erst von den Plänen 14-13 bis 14-16 verwendet.

## Für MORNING-CHECKS

- Nach dem Merge der Welle 1 `node --test test/unit/budget.test.mjs` prüfen: contacts.html und settings.html müssen wieder grün sein (abhängig von 14-02).
- Entscheidung: kein Budget angehoben, obwohl zwei Budget-Tests im Einzelstand rot sind (D-11, 14-02 verlangt unveränderte Budgets).
- Entscheidung: `test/e2e-server/conflict.spec.js` außerhalb von `files_modified` angepasst, noch ohne E2E-Lauf. Die Server-E2E der Phase muss den Label-Konflikt-Test mit abdecken.

## Self-Check: PASSED

- Dateien `src/i18n/de.js`, `src/i18n/en.js`, `test/unit/i18n.test.mjs`, `test/e2e-server/conflict.spec.js` geändert und committet.
- Commits `56c1525`, `6c37168`, `6c50a22` vorhanden.
- `node --test test/unit/i18n.test.mjs`: 14 grün, 0 rot.
