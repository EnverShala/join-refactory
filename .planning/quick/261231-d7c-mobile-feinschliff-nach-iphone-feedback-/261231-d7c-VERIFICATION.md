---
phase: quick-261231-d7c
verified: 2026-12-31T00:00:00Z
status: human_needed
score: 5/6 must-haves verified
overrides_applied: 0
human_verification:
  - test: "Ergebnis der vom Orchestrator parallel gestarteten vollen E2E-Suite prüfen (Edge, 2 Worker, Stand c6d6613)"
    expected: "Alle Tests grün, keine Wackler, inklusive mobile-shell.spec.js und dem Block 'Mobil mit Touch'"
    why_human: "Die Verifikation durfte keine Playwright-Tests ausführen (Port-Konflikt)"
  - test: "iPhone (Safari): Befehlspalette öffnen, außerhalb tippen, erneut öffnen und per X schließen"
    expected: "Die Palette schließt beide Male, nichts darunter wird angeklickt, der Fokus liegt wieder auf dem Auslöser"
    why_human: "Playwright-WebKit ist nicht identisch mit iOS Safari, das Touch-Verhalten am Backdrop ist gerätespezifisch"
  - test: "iPhone: Bottom-Nav, Fußzeile und Board-Scrollen ansehen"
    expected: "Vier gleiche Zellen, Hervorhebung füllt die Zelle, 'Aufgabe / hinzufügen' zentriert, Fußzeile in einer Zeile, Toolbar scrollt mit, Header verdeckt keine fokussierte Karte"
    why_human: "Optik und reale Schriftmetrik (13 px, Umbruchgrenzen) nur am Gerät beurteilbar"
---

# Quick 261231-d7c: Verifikationsbericht Mobile-Feinschliff

**Ziel:** Mobil-Feinschliff nach iPhone-Feedback (Bottom-Nav, Befehlspalette, Board-Toolbar, Fußzeile, Fokus unter dem Header).
**Stand:** HEAD c6d6613, Diff 31a4b9f..HEAD
**Status:** human_needed. Keine Lücken gefunden.
**Re-Verifikation:** Nein

## Wahrheiten

| # | Wahrheit | Status | Beleg |
|---|---|---|---|
| 1 | Bottom-Nav: 4 gleiche Zellen, volle Hervorhebung, zentriert | VERIFIED (statisch) | nav.css: `repeat(4, minmax(0, 1fr))`, `li { display: flex }`, `.bottom-item { flex: 1; text-align: center }`, `justify-content: center` entfernt (Icons auf einer Linie); Farben unverändert; Ziele min. 44 px. Unter 361 px `gap: 0` und 13 px. Tests A und A2 |
| 2 | Palette per Backdrop-Tap, X und Esc schließbar, Fokus zurück | VERIFIED (statisch) | palette.js: `bindLightDismiss` direkt am Dialog (Start und Ende außerhalb), X-Knopf mit `palette.close` (DE/EN, Aktualisierung bei `localechange`), `dialog.close()` löst den Fokus-Listener aus ui/dialog.js aus; shortcuts.js übergibt den Auslöser; Esc unverändert. Ursache belegt: Im alten Stand gab es weder Backdrop-Handler noch Schließen-Knopf |
| 3 | Toolbar mobil/niedrig static, Desktop sticky | VERIFIED | toolbar.css: `@media (max-width: 860px), (max-height: 600px) { position: static }`, Basis bleibt sticky. Tests B, C, D |
| 4 | Fokus nicht unter Header oder Bottom-Nav | VERIFIED (statisch) | board.css: mobil `scroll-padding-block-start` = Header + 2 x Abstand (56 + 16 = 72 px, Header-Unterkante 64 px); `scroll-padding-block-end` in shell.css unverändert. Test B |
| 5 | Fußzeile einzeilig bei 390 px, Reflow bei 320 px, mindestens 24 px | VERIFIED (statisch) | shell.css unter 640 px: `gap: 0`, `padding-inline: 6px`, 13 px, `min-block-size: 44px`; `flex-wrap: wrap` bleibt. Tests E, F |
| 6 | Keine Erwartung gelockert, Konfiguration unverändert, test:fast und volle E2E grün | UNCERTAIN | `git diff c5ffa3f..HEAD -- playwright.config.js` ist leer. In den E2E-Specs nur neue Datei und angehängte Tests. Lint und i18n/Budget-Unit (29/29) selbst ausgeführt und grün. Volle E2E und Server-Tests nicht selbst ausgeführt |

**Ergebnis:** 5/6. "VERIFIED (statisch)" heißt: Code und Tests gelesen, Laufzeitverhalten hängt am parallelen E2E-Lauf.

## Artefakte und Verknüpfungen

| Artefakt / Verknüpfung | Status | Anmerkung |
|---|---|---|
| nav.css, toolbar.css, board.css, shell.css, palette.css | VERIFIED | Über styles/index.css geladen (Budget-Ressourcengraph) |
| src/app/palette.js | VERIFIED | `closedby` kommt nur noch im Kommentar vor (siehe Abweichung) |
| test/e2e/mobile-shell.spec.js, palette.spec.js | VERIFIED (vorhanden, substanziell) | Nicht ausgeführt |
| palette.js -> ui/dialog.js (Fokus) | WIRED | close-Listener fokussiert den Auslöser |
| palette.js -> de.js / en.js | WIRED | `palette.close` in beiden, Schlüsselmengen gleich |

Datenfluss-Trace entfällt (keine neuen Datenquellen).

## Abweichung "kein closedby=any"

Plausibel und unschädlich. Der eigene pointerdown/click-Handler deckt das Schließen in allen Engines ab, `closedby="any"` wäre nur ein Zusatz gewesen. Ohne das Attribut bleibt bei modalem Dialog der Standard (Esc bzw. cancel). Die Begründung (Playwright-WebKit schloss schon während der Geste und der Tipp klickte durch) widerspricht der Annahme im Plan, WebKit kenne `closedby` nicht. Ich konnte sie ohne WebKit-Lauf nicht nachprüfen. Sie steht im Code-Kommentar und in MORNING-CHECKS E-02. Test 1 sichert das Nicht-Durchklicken ab. Ein Override ist nicht nötig, weil keine Wahrheit betroffen ist.

## CSS-Budget

Dokumentiert (Kommentar in test/unit/budget.test.mjs und MORNING-CHECKS), begründet und regelkonform (auf ganze KB aufgerundet plus 1 KB).

| Seite | Selbst gemessen | Altes Budget | Neues Budget |
|---|---|---|---|
| contacts.html | 26824 B | 26624 B (überschritten) | 28 KB |
| settings.html | 27827 B | 27648 B (überschritten) | 29 KB |

Nur die beiden tatsächlich überschrittenen Seiten wurden angehoben. Die dokumentierten Messwerte liegen 18 B über meiner Messung (ohne Folgen). JS-Budgets eingehalten.

## Anti-Patterns

Keine TBD/FIXME/XXX/TODO und kein `.skip`/`.only` in hinzugefügten Zeilen.

## Hinweise (nicht blockierend)

- Laut SUMMARY lief die volle E2E-Suite (632/632) vor Commit 25eab71; der parallele Lauf schließt diese Lücke.
- Der als vorbestehend gemeldete WebKit-Fehler (Kürzel `n`) wurde nicht nachgeprüft.
- Die Commits nennen "Claude Opus 5.5" als Co-Autor, wie im Plan vorgegeben.
- SUMMARY.md und dieser Bericht sind noch nicht committet.

---
_Verifier: Claude (gsd-verifier)_

## Nachtrag Orchestrator (2026-12-31)

- Volle statische E2E-Suite auf main c6d6613 (`npx playwright test --project=edge --workers=2`): 632/632 grün (16,8 min). Offener Punkt 1 damit erledigt.
- `npm run test:fast` auf main: Exit 0, Unit 796/796, Server 178/178.
- Offen bleibt nur die manuelle Prüfung auf dem echten iPhone nach dem Deploy.
