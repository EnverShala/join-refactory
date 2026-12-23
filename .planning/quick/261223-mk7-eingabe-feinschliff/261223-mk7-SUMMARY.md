---
phase: quick-261223-mk7
plan: 01
status: complete
completed: 2026-12-23
commits:
  - 03042cf feat(input): barrierefreier Eingabefilter für Telefon und WIP-Limit
  - 9c1d3c4 fix(forms): Feldgrenzen, Eingabeattribute und Duplikatprüfungen
  - f7552e2 fix(task): Zeichenzähler, Eingabehinweise und vollflächige Aktionsleiste
  - f0bde0f fix(ui): zentrierter Auth-Footer und kompakter Gastmodus-Hinweis
---

# Quick 261223-mk7: Eingabe-Feinschliff

Antwort auf „keine Buchstaben im Telefonfeld“: Telefon- und WIP-Feld filtern jetzt beim Tippen, Einfügen und Autofill (Allowlist je Codepoint). Jede Abweisung zeigt einen sichtbaren, per `aria-describedby` verknüpften Hinweis und wird über `#announcer` (polite) angesagt. Zusätzlich sind Feldgrenzen, Duplikatprüfungen, Zähler und drei sichtbare Kleinigkeiten (Task-Aktionsleiste, Auth-Footer, Gastmodus mobil) erledigt.

## Audit Ist -> Umgesetzt

| # | Feld | Umgesetzt | Task |
|---|---|---|---|
| 1 | Telefon | Filter (`+0-9 ()/-`, Leerzeichen), Hinweis plus Ansage, maxlength 40, PHONE_RE beim Speichern unverändert | 1 |
| 2 | WIP-Limit | type=text, inputmode numeric, maxlength 3, Ziffernfilter, Bereich 1–99 beim Übernehmen unverändert | 1 |
| 3 | Kontakt-Name | maxlength 60 (eigenes Konto) bzw. 80, autocomplete off, spellcheck false | 2 |
| 4 | Kontakt-E-Mail | maxlength 254, Attribute, Duplikat (case-insensitiv, eigene ID ausgenommen) mit Feldfehler samt Namen | 2 |
| 5 | Login | E-Mail 254, Passwort 128, spellcheck/autocapitalize off | 2 |
| 6 | Signup | dito; Hinweistext „8 bis 128 Zeichen.“ | 2 |
| 7 | Datenschutz-Checkbox | OK, keine Änderung | – |
| 8 | Task-Titel | Zähler „n von 120 Zeichen“, Ansage nur bei Erreichen des Limits | 3 |
| 9 | Beschreibung | Zähler „n von 2000 Zeichen“ | 3 |
| 10 | Fälligkeit | Vergangenheit erlaubt, nicht blockierender Hinweis `#dueDate-past` | 3 |
| 11 | Unteraufgaben neu | Limit-Hinweis `#subtask-limit` plus Ansage, Button `aria-disabled` | 3 |
| 12 | Unteraufgaben Zeilen | OK | – |
| 13 | Labels | OK (UI 24 strenger als Schema 40, bewusst wegen Pill-Breite) | – |
| 14 | Anhänge | Leertext „Keine Anhänge.“ | 3 |
| 15 | Board-Suche | spellcheck false, autocapitalize off | 2 |
| 16 | Spalte anlegen/umbenennen | Duplikatprüfung (`isDuplicateColumn`, `normalizeText`), Fehler `column.error.duplicate` | 2 |
| 17–19 | Einstellungen | OK | – |

Teil C: Task-Aktionsleiste opak (`--surface-solid`), dialogbreit und bündig am unteren Rand; Auth-Footer zentriert (`.auth-foot ul`); Gastmodus mobil (<= 640 px) als Icon plus „Gastmodus“, Langfassung visually-hidden im DOM und als `title`.

## Entscheidungen

- **Filtern statt Validieren** nur bei geschlossenem Zeichensatz (Telefon, WIP). Nie still: sichtbarer Hinweis plus Ansage. Die Schema-Validierung beim Speichern bleibt die maßgebliche Grenze, der Filter ist nur UX.
- **Hinweis-Lebensdauer:** kein Zeitlimit (2.2.1). Der Hinweis bleibt, bis das Feld verlassen wurde und danach eine erlaubte Eingabe erfolgt (oder das Formular zurückgesetzt wird). Dies folgt dem Plantext und dem E2E-Test (Tippen von „03a0 b12“ lässt den Hinweis sichtbar).
- **IME/Autofill:** `beforeinput` für insertText/Paste/Drop/Replacement, `input`-Fallback (Caret wird korrigiert) und `compositionend`. Kein keydown-Filter.
- **Kein Passwort-Bestätigungsfeld:** bewusst, der Anzeigen-Schalter ersetzt es (D-08 fordert keins, GOV.UK/NIST raten bei Show-Toggle davon ab).
- **UI-Grenzen strenger als Schema** bei Spalten (40 statt 60) und Labels (24 statt 40) bleiben bewusst (Layout/Pill-Breite).
- `isDuplicateColumn` liegt neben `isDuplicateLabel` in `src/board/label-logic.js` (Unit-Test ergänzt).

## Abweichungen

- **[Rule 3] Task-Dialog als Spaltenlayout:** `.task-dialog[open]`, `.task-form` und `.task-detail` sind nun Flex-Spalten mit `margin-block-start: auto` an der Leiste, sonst saß die Leiste bei kurzem Inhalt (390 px, Vollbild) nicht am unteren Rand. Sticky bezieht sich auf die Content-Box des Dialogs, daher `inset-block-end: calc(-1 * var(--space-lg))`.
- **Commit-Trailer:** Der Auftrag nannte „Claude Opus 5.5“, die verbindliche Attribution der Umgebung lautet „Claude Sonnet 5.5“. Verwendet wurde letztere (Session-Zeile identisch).
- Der Test „Kontakt-Name maxlength“ prüft 80 bei neuem Kontakt, 60 im Eigenes-Konto-Test (kein separater Test).
- Erster Gesamtlauf-Versuch scheiterte, weil ein verwaister Server-Prozess von einem abgebrochenen Lauf Port 4173 belegte (beendet, Lauf wiederholt).

## Tests

- Unit/Lint/Kontrast/Deps (`npm run test:fast`): 501 bestanden, 0 Fehlschläge.
- Je Task die betroffenen Specs gezielt grün (Task 1: contacts/columns 20; Task 2: contacts/columns/auth/filter 48; Task 3: task-dialog/attachments/a11y/contrast-browser/forced-colors 254; Task 4: layout/shell/auth 37).
- Gesamtlauf `npm test`: Der erste vollständige E2E-Lauf (6 Worker, Rechner stark ausgelastet, Einzeltests 15 bis 30 s statt 5 s) ergab 507 bestanden, 27 Fehlschläge plus 16 Flaky, ausschließlich Timeouts/Last (a11y/axe, contrast-probe, data, network u. a.). Alle betroffenen Dateien einzeln mit 3 bis 4 Workern wiederholt: 105 (contrast-probe, data, network, attachments, columns, move-service, palette, task-dialog, labels, dnd, keyboard-flow, move-menu) und 225 (a11y) bestanden, 0 Fehlschläge.
- `npm run test:perf` einzeln: grün (INP move P30 40 ms, dialog 32 ms, filter 48 ms).
- Hinweis: `.planning/quick/261223-n7y-glas-design-shell/` ist nicht Teil dieses Plans (untracked, unverändert).
