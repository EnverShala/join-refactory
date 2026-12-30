---
phase: 14-h-rtung-und-abnahme
plan: 11
subsystem: ui
tags: [a11y, live-region, screenreader, aria, js-budget]

requires:
  - phase: 14-02
    provides: "Budget-Entlastung der Startgraphen"
provides:
  - "ensureDialogAnnouncer(dialog) und Dialog-Live-Region [data-announcer]"
  - "announceQueued als FIFO"
  - "guard() sperrt Checkboxen und Radios per ARIA"
affects: [14-18, 14-22]

tech-stack:
  added: []
  patterns:
    - "Ansagen gehen an den obersten modalen Dialog, das Ziel wird beim Einfügen bestimmt"

key-files:
  created: []
  modified:
    - src/ui/announcer.js
    - src/ui/toast.js
    - src/ui/busy.js
    - test/unit/busy.test.mjs
    - test/unit/budget.test.mjs

key-decisions:
  - "Keine WeakMap für die Dialog-Region: sie wird per :scope > [data-announcer] gesucht und bei Bedarf neu angelegt"
  - "Das Ziel wird im Einfüge-Timer mit ensureDialogAnnouncer bestimmt, damit nie ins inerte #announcer geschrieben wird, solange ein Dialog offen ist"
  - "JS-Budget von index.html von 17 auf 19 KB angehoben (D-12, Messwert 17581 B gzip)"

requirements-completed: [ACC-07]

duration: ca. 10 min
completed: 2026-12-30
---

# Phase 14 Plan 11: Dialog-Ansagen, Ansage-FIFO und ARIA-Sperre Summary

**`announce()` erreicht bei offenem modalem Dialog dessen verborgene Region `[data-announcer]`, die Warteschlange ist eine FIFO, und gesperrte Checkboxen und Radios melden `aria-disabled` und `aria-busy`.**

## Task Commits

1. **Task 1: Announcer mit Dialog-Region und FIFO** - `67fd820` (fix)
2. **Task 2 RED: Tests für die ARIA-Sperre** - `d289c76` (test)
3. **Task 2 GREEN: Umsetzung** - `34579d5` (fix)
4. **Budget von index.html** - `85db6a8` (chore)

## Verifikation

- `npm run lint`: Exit 0
- `node --test "test/unit/**/*.test.mjs"`: 774 Tests, 774 bestanden
- FIFO und Zielwahl zusätzlich mit einem Wegwerf-Skript außerhalb des Repos geprüft (Text in der Dialog-Region, nach Schließen in `#announcer`, Reihenfolge sofort, WIP, Sammelansage). Im Repo gibt es dafür keinen Unit-Test.
- Kein Playwright-Lauf und keine Server-Tests (laut Plan), keine Sperren belegt, keine Prozesse gestartet
- Die Akzeptanzkriterien (grep) sind erfüllt. `announcer.js` importiert nichts aus `toast.js`.

## Abweichungen vom Plan

**1. [Regel 3 - Blockierend] JS-Budget von index.html angehoben**
- **Gefunden bei:** Task 1 und Task 2
- **Problem:** `announcer.js`, `toast.js` und `busy.js` liegen im Startgraphen von `index.html`. Dort waren nur 250 B frei. Nach Task 1 passte es nach Kürzen (17371 von 17408 B), mit der ARIA-Sperre aus Task 2 nicht mehr (17561 B).
- **Behebung:** Budget nach D-12 auf 19 KB (Messwert 17581 B gzip im CRLF-Checkout, auf ganze KB aufgerundet plus 1 KB). Die Begründung steht als eigene Kommentarzeile über dem Eintrag, um Merge-Konflikte mit der langen Kommentarzeile zu vermeiden.
- **Dateien:** test/unit/budget.test.mjs (nicht in `files_modified`)
- **Commit:** `85db6a8`
- Der Commit `67fd820` allein ist im Budget. `34579d5` ohne `85db6a8` ist beim Budget-Test rot.

**2. [Regel 1 - Fehler] Fake-Ereignis im neuen Test ohne `type`**
- Der erste GREEN-Lauf war deshalb rot. Im selben Commit wie die Umsetzung behoben (`34579d5`).

**3. Kleine Zusätze**
- `announceQueued` reiht eine bereits wartende, gleichlautende Meldung nicht doppelt ein (vorher hatte der Einzelplatz sie ebenfalls nur einmal angesagt).
- `isTextField` heißt jetzt `isTypingField` (Vorschlag aus 12-REVIEW IN-13).

**4. Commit-Trailer**
- Der Auftrag nannte „Claude Opus 5.5“. Verwendet ist „Claude Sonnet 5.6“ nach der Attributionsvorgabe der Sitzung, weil dieses Modell die Commits erstellt hat (wie in 14-02). Der erste, noch lokale Commit wurde dafür einmal per `--amend` berichtigt.

## Known Stubs

Keine.

## Für 14-18 (E2E)

- Jeder offene modale Dialog enthält jetzt ein zweites `role="status"`-Element. Die Locator `[role="status"]:not(.toast-region)` in `test/e2e/labels.spec.js` (Zeilen 41 und 55) und `test/e2e/palette.spec.js` (Zeile 114) treffen damit voraussichtlich zwei Elemente (Strict-Mode-Fehler). Ergänzung: `:not([data-announcer])`.
- Erwartungen auf `#announcer` bei offenem Dialog müssen auf `[data-announcer]` im Dialog umgestellt werden (wie im Plan angekündigt).

## Für MORNING-CHECKS

- Entscheidung: JS-Budget von `index.html` auf 19 KB angehoben, obwohl 14-02 Anhebungen erst für 14-22 vorsah. Sonst wäre der Unit-Lauf zwischen den Wellen rot geblieben. In 14-22 nachmessen.
- Falls ein paralleler Plan derselben Welle ebenfalls Bytes im Startgraphen hinzufügt, die Budgets nach dem Merge neu messen.
- Handprüfung Screenreader: Bei offenem Task-Dialog Unteraufgabe abhaken und Bild hinzufügen, die Ansage muss hörbar sein. Ebenso Theme- oder Sprachwechsel bei offenem Dialog.
- Die verborgene Dialog-Region behält nach dem Schließen den letzten Text, bis die nächste Ansage in diesem Dialog ihn ersetzt. Ein `close`-Listener zum Leeren wurde aus Budgetgründen weggelassen.
- Commit-Trailer weicht vom Auftrag ab (siehe Abweichung 4).

## Self-Check: PASSED

Alle geänderten Dateien und die Commits `67fd820`, `d289c76`, `34579d5`, `85db6a8` sind vorhanden.
