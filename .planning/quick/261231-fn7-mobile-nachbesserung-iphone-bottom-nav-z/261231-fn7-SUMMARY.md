---
phase: quick-261231-fn7
plan: 01
status: complete
subsystem: ui-mobile
tags: [mobile, ios, dialog, touch, scroll-snap]
requires: [quick-261231-d7c]
provides:
  - zentrale Light-Dismiss-Hilfe (bindLightDismiss, requestDismiss) in src/ui/dialog.js
  - iPhone-15- und Touch-Gesten-Specs
key-files:
  created:
    - test/e2e/iphone-touch.spec.js
    - test/e2e/dialog-touch-dismiss.spec.js
    - test/e2e/board-touch-scroll.spec.js
  modified:
    - src/ui/dialog.js
    - src/app/palette.js
    - src/app/contacts/controller.js
    - src/board/labels-dialog.js
    - styles/components/nav.css
    - styles/components/dialog.css
    - styles/components/board.css
    - test/e2e/mobile-shell.spec.js
    - .github/workflows/ci-deploy.yml
    - .planning/MORNING-CHECKS.md
requirements: [QUICK-261231-fn7]
completed: 2026-12-31
---

# Quick-Task 261231-fn7: Mobile-Nachbesserung nach iPhone-Feedback

Bottom-Nav-Inhalt ist mittig, ein Tipp außerhalb schließt die modalen Dialoge (zentral, per Touch-Ereignissen), und das Board lässt sich mobil bis „Spalte hinzufügen“ wischen.

## Ursachen (belegt)

| Befund | Ursache | Beleg |
|---|---|---|
| Bottom-Nav | `.bottom-item` (Flex-Spalte) ohne `justify-content` | 390/320 px: oben 4 px, unten 22,2 px |
| Kontakt-Dialog | gar kein Backdrop-Handler (nur `palette.js` hatte einen) | grep |
| Befehlspalette | Handler hing am `click`; iOS liefert für `::backdrop` ohne `cursor: pointer` keinen | aus Code und WebKit-Verhalten abgeleitet, im Test mit unterdrücktem click nachgestellt; auf echtem Gerät zu bestätigen |
| Board | `x mandatory` mit Snap-Punkten nur an `.column`, nicht an `.column-add` | echte Touch-Geste bei 390 px: vorher `scrollLeft` 945/1227 (28 px vom Bereich sichtbar), nachher 1227/1227 |

`dnd.js` ist nicht beteiligt und unverändert.

## Geprüfte Dialoge

| Dialog | Tipp außerhalb | Anbindung |
|---|---|---|
| Aufgabe | wie Esc, bei Änderungen Rückfrage (gleich wie X) | openDialog |
| Archiv | schließen wie X | openDialog |
| Lightbox | schließen wie X | openDialog |
| Kontakt | wie X, bei Änderungen Rückfrage | eigener Handler |
| Löschkonflikt (Kontakt) | wie X | openDialog |
| Spalten (Umbenennen, WIP, Löschen) | wie Abbrechen | openDialog |
| Labels | wie X | openDialog |
| Label-Löschbestätigung | wie „Behalten“ | jetzt openDialog statt showModal |
| Tastaturhilfe, Palette | schließen | openDialog |
| Daten-Dialoge, Konto löschen | wie Esc, während laufender Operation gesperrt | openDialog, bestehende cancel-Handler |

## Commits

- f7d7403 test: Bottom-Nav-Inhaltsblock je Zelle mittig prüfen (rot)
- 4f0f788 fix: Bottom-Nav-Inhalt je Zelle vertikal zentriert
- 94ee53f ci: WebKit im Job e2e installieren
- 2713d93 test: iPhone- und Gesten-Specs für Light-Dismiss (rot)
- 1076af0 fix: Tipp außerhalb schließt alle modalen Dialoge
- 763fbec test: Board-Wischen bis Spalte hinzufügen prüfen (rot ohne Snap-Punkt)
- a11a4fa fix: Board mobil bis Spalte hinzufügen wischbar
- docs: MORNING-CHECKS um Testzahlen ergänzt

## Tests

| Lauf | Ergebnis |
|---|---|
| `npx playwright test --project=edge --workers=2` | 651 passed, 0 skipped, 0 failed, 0 flaky (18,4 min) |
| `npm run test:fast` | grün; Unit 796/796; Server-Tests waren darin mangels `server/node_modules` übersprungen |
| `npm run test:server` (nach `npm --prefix server ci`) | 178 passed, 0 failed; DB-Suiten übersprungen (kein Test-Postgres) |
| WebKit: palette, mobile-shell, CDP-Specs | 26 passed, 10 skipped (CDP), 1 failed (bekannt aus d7c: „n öffnet auf dem Board den Dialog“) |
| Firefox: CDP-Specs | 10 skipped, kein Fehler beim Kontextaufbau |

`iphone-touch.spec.js` läuft auch im Edge-Lauf in WebKit (iPhone 15). Budgets und `playwright.config.js` unverändert, keine neuen i18n-Schlüssel.

## Abweichungen vom Plan

1. **[Rule 3] CDP-Geste:** `Input.synthesizeScrollGesture` mit Touch bewegt in Chromium unter Windows nichts (Gegenprobe auf nacktem Scroll-Container). `board-touch-scroll.spec.js` nutzt `Input.dispatchTouchEvent` und `test.slow()`; der Begriff `synthesizeScrollGesture` steht dort nur im Kommentar.
2. **[Rule 1] Aufgaben-Dialog:** Die Planannahme „kein Dialog füllt den Viewport“ stimmt nicht. Aufgaben- und Archiv-Dialog sind bis 640 px bildschirmfüllend, dort gibt es kein „außerhalb“. Layout unverändert, Test im iPhone-Querformat (MORNING-CHECKS E-06).
3. **Test-Setup:** Die Board-Tests in `iphone-touch.spec.js` nutzen `guestBoard`, weil der reine Session-Seed keine Spalten anlegt.
4. Zusätzlicher Gestentest „Hin- und Zurückwischen schließt nicht“.

## Offen

- Handprüfung auf dem echten iPhone nach dem Deploy (MORNING-CHECKS).
- Touch-Specs und WebKit-Installation erst im nächsten CI-Lauf unter Linux belegt.
- Nicht gepusht.

## Known Stubs

Keine.

## Self-Check: PASSED

Die drei neuen Specs sind committet, die sieben Task-Commits stehen im Log, der Arbeitsbaum ist bis auf diese SUMMARY sauber.
