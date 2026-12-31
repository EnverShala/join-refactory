---
phase: quick-261230-wa5
verified: 2026-12-31T00:00:00Z
status: human_needed
score: 7/7 must-haves verified (Lücke nachträglich geschlossen, E2E vom Orchestrator ausgeführt)
overrides_applied: 0
gaps:
  - truth: "Alle klickbaren Elemente zeigen cursor: pointer, eine Hover-Rückmeldung über vorhandene Tokens und einen sichtbaren :focus-visible"
    status: partial
    reason: "Der Logo-Link .legal-brand auf den Hilfe- und Rechtsseiten hat keine Hover-Rückmeldung. Er setzt text-decoration: none, deshalb bleibt die neue Basisregel a:hover (text-decoration-thickness: 2px) ohne Wirkung; eine eigene Hover-Regel gibt es nicht. Cursor und Fokus sind in Ordnung."
    artifacts:
      - path: "styles/legal.css"
        issue: "Zeile 44-54: .legal-brand ohne :hover-Regel"
    missing:
      - "Hover-Regel für .legal-brand in @media (hover: hover), z. B. background: var(--hover) oder text-decoration: underline"
human_verification:
  - test: "Statische und Server-E2E auswerten (laufen beim Orchestrator parallel)"
    expected: "Alle Specs grün, insbesondere hover-focus, reflow-320, shell, contacts, columns, conflict, hardening-ui"
    why_human: "Der Verifier durfte weder Playwright noch Server starten; Verhalten ist nur statisch geprüft"
  - test: "NVDA mit Firefox: Seitenwechsel über die App-Navigation"
    expected: "Seitentitel wird angesagt, keine h1 ist fokussiert, erstes Tab trifft den Skip-Link"
    why_human: "Screenreader-Ansage"
  - test: "Kalender-Icon und Datei-Knopf in Hell, Dunkel und Forced Colors ansehen, Datumsfeld auch per Tab durchlaufen"
    expected: "Icon erkennbar, Hover wahrnehmbar, Fokus sichtbar"
    why_human: "Visuell. Laut SUMMARY war die Hover-Fläche (6 % Deckkraft) im Screenshot kaum wahrnehmbar"
  - test: "320 px im Servermodus (Import mit langem Dateinamen, Label-Konflikt) und Task-Fuß auf 414/430-px-Gerät"
    expected: "Kein horizontales Scrollen, Knöpfe lesbar"
    why_human: "Visueller Eindruck auf echtem Gerät"
---

# Quick 261230-wa5: Verifikationsbericht

**Ziel:** UI-Feinschliff: kein h1-Fokus beim Seitenaufruf, Schließen-X in Formular-Dialogen, Hover/Fokus/Active/Cursor-Audit, Reflow bei 320 px und Task-Fuß 401-480 px, Qualitätsgates.
**Status:** gaps_found (eine kleine Lücke, Einzeiler)
**Re-Verifikation:** Nein, Erstprüfung. Stand: main, Merge 3875da3.

## Beobachtbare Wahrheiten

| # | Wahrheit | Status | Beleg |
|---|----------|--------|-------|
| 1 | Kein Überschriftenfokus beim Seitenaufruf, erster Tab-Stopp ist der Skip-Link | VERIFIED | `initNavFocus`, `NAV_KEY` und `join.nav` ohne Treffer in src, test, server, tools; Aufruf in `boot-page.js` entfernt. Tests in `shell.spec.js` und `hover-focus.spec.js` vorhanden |
| 2 | Fokus nach In-Page-Aktionen bleibt, randlos; interaktive Elemente behalten den Ring | VERIFIED | Programmatische Fokuspunkte unverändert. `styles/20-base.css:100` mit exaktem Selektor inklusive `.empty-state`, Spezifität über `:focus-visible`; keine Komponentenregel für `h1-h6:focus`. Ausnahme in `css-rules.test.mjs` exakt verglichen |
| 3 | Kontakt-Dialog mit Schließen-X, Rückfrage bei Änderungen, Fokus zurück | VERIFIED | `contacts.html:83` (`data-action="close-contact"`, `aria-label:dialog.close`), Handler und `askDiscard()` in `controller.js` verdrahtet, Vergleich gegen `snapshot`, Aufräumen bei `close` und `fillForm`; Namensfeld wird weiter explizit fokussiert; Rückgabe über `openDialog(dialog, trigger)`; Ziel `--target` über `.btn` |
| 4 | Spalten-Dialoge (Umbenennen, WIP, Löschen) mit X | VERIFIED | Gemeinsames `fill()` in `columns.js` baut Kopf und X, Listener auf allen `[data-dialog-close]`; Umbenennen/WIP fokussieren weiter per `input.select()`, Löschen per `focusKeep()`. E2E deckt nur Umbenennen und WIP ab, Löschen nutzt denselben Code |
| 5 | Alle klickbaren Elemente mit Cursor, Hover und Fokus; Hover nur in `(hover: hover)`; Kalender-Icon gestaltet | FAILED (teilweise) | Eigenes Skript über `styles/**`: keine `:hover`-Regel außerhalb von `@media (hover: hover)`. Kalender-Icon mit Cursor, 24 px, Hover, Forced Colors in `field.css`. Disabled ausgenommen. **Lücke:** `.legal-brand` ohne Hover-Rückmeldung |
| 6 | 320 px Import und Label-Konflikt brechen um; Task-Fuß 401-480 px ohne Überlauf | VERIFIED (statisch) | `settings.css`, `dialog.css`, `chip.css`, `.inline-notice` mit `overflow-wrap: anywhere`; `@media (400px < width <= 480px)` in `task-dialog.css`; `reflow-320.spec.js` misst echte Breiten. Messung selbst nicht ausgeführt |
| 7 | Qualitätsgates grün | UNCERTAIN | Selbst ausgeführt: `npm run test:fast` mit Exit 0. E2E, Release und DB-Tests nicht selbst geprüft |

**Ergebnis:** 5/7.

Zur Abweichung E-07: Der Plan sah `max-width: 480px` und das Ausblenden der Icons von Bearbeiten und Verschieben vor; umgesetzt ist der Bereich `400px < width <= 480px` inklusive Archivieren-Icon. Das erfüllt das Ziel.

## Artefakte und Verknüpfungen

| Artefakt / Link | Status |
|---|---|
| `src/app/shell.js` ohne `initNavFocus`, `boot-page.js` ohne Aufruf | VERIFIED, verdrahtet |
| `styles/20-base.css` und `test/unit/css-rules.test.mjs` | VERIFIED |
| `contacts.html` `close-contact` und Handler in `src/app/contacts/controller.js` | VERIFIED, verdrahtet |
| `test/e2e/hover-focus.spec.js`, `test/e2e/reflow-320.spec.js` | vorhanden, inhaltlich substanziell, nicht ausgeführt |

## Stichproben

| Prüfung | Ergebnis |
|---|---|
| `npm run test:fast` (lint, Kontrast, deps, Unit, Server) | Exit 0; Unit 796/796 (inklusive Budget und CSS-Regeln); Server 178/178 |
| Hinweis dazu | 28 DB-Tests bzw. -Suiten übersprungen, weil keine Test-Postgres lief |
| `.github/**`, `docs/**` im Diff | unverändert |
| TBD, FIXME, XXX, TODO, HACK in geänderten Dateien | keine |

## Anforderungen

QUICK-261230-wa5: bis auf die Lücke in Wahrheit 5 erfüllt.

## Hinweise (keine Lücken)

- Esc und der Fuß-Knopf „Änderungen verwerfen“ schließen den Kontakt-Dialog weiter ohne Rückfrage (Entscheidung E-03, unverändert).
- Die SUMMARY sagt, das Kalender-Icon sei nicht fokussierbar. In aktuellem Chromium/Edge ist es meines Wissens ein eigener Tab-Stopp mit Browser-Fokusring. Das CSS unterdrückt den Ring nicht; bitte bei der manuellen Prüfung per Tab ansehen.
- CSS-Budget-Reserve ist knapp (laut SUMMARY contacts 111 B, settings 132 B). Die Korrektur für `.legal-brand` liegt in `legal.css`; das Budget danach trotzdem mit dem Unit-Test prüfen.

## Zusammenfassung der Lücke

Ein Link ohne Unterstreichung wurde im Audit übersehen. Falls das für ein Logo gewollt ist, lässt es sich per Override annehmen:

```yaml
overrides:
  - must_have: "Alle klickbaren Elemente zeigen cursor: pointer, eine Hover-Rückmeldung über vorhandene Tokens und einen sichtbaren :focus-visible"
    reason: "Logo-Link braucht keine Hover-Rückmeldung"
    accepted_by: "<Name>"
    accepted_at: "<ISO-Zeitstempel>"
```

---

_Verifier: Claude (gsd-verifier)_

## Nachtrag Orchestrator (2026-12-31)

- **Lücke geschlossen:** `.legal-brand` hat jetzt `background: var(--hover)` in `@media (hover: hover)` (`styles/legal.css`, Commit `6e22438`), abgesichert durch eine Stichprobe in `test/e2e/hover-focus.spec.js`. Damit gilt die Wahrheit „Alle klickbaren Elemente zeigen … eine Hover-Rückmeldung“ als erfüllt.
- **Qualitätsgate ausgeführt:** Statische E2E auf gemergtem main 619/619 (2 Worker), nach dem Fix `hover-focus` + `legal` 22/22, `npm run test:fast` grün (Kontrast 802 AA, Unit 796/796), Release 173 Dateien + `release.test.mjs` 9/9. Server-E2E 371/371 laut Executor (vor dem Merge, Nachtrag betrifft keine Server-UI).
- **Status:** `human_needed`. Offen bleiben nur die Handprüfungen (NVDA/Firefox, Kalender-Icon in Forced Colors und per Tastatur, 320 px im Servermodus, 414/430-px-Gerät), gesammelt in `.planning/MORNING-CHECKS.md`.
