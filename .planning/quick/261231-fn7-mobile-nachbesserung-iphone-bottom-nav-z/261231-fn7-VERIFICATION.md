---
phase: quick-261231-fn7
verified: 2026-12-31T11:32:00Z
status: human_needed
score: 10/10 must-haves verified
overrides_applied: 0
human_verification:
  - test: "Entscheidung: Aufgaben- und Archiv-Dialog im iPhone-Hochformat"
    expected: "Du bestätigst, dass diese bildschirmfüllenden Dialoge dort nur über das X schließen (MORNING-CHECKS E-06), oder verlangst einen Rand zum Antippen (Layoutänderung)."
    why_human: "Das Ziel nennt 'Aufgabe' ausdrücklich. Bis 640 px gibt es dort kein 'außerhalb' (task-dialog.css Z. 11-17 und 333-339)."
  - test: "Echtes iPhone (Safari), nach Deploy: Palette, 'Kontakt anlegen/bearbeiten' und Spalten-Dialog per Tipp außerhalb schließen, auch bei geöffneter Bildschirmtastatur"
    expected: "Dialog schließt, bei Eingaben kommt die Verwerfen-Rückfrage, kein Durchklicken auf die Bottom-Nav"
    why_human: "Die iOS-Ursache ist abgeleitet. Playwright-WebKit liefert den click und bildet weder iOS-Ereignisverhalten noch die Tastatur ab."
  - test: "Echtes iPhone: Board bis 'Spalte hinzufügen' wischen, Spalte anlegen, Long-Press-Drag einer Karte"
    expected: "Bereich rastet vollständig ein und ist bedienbar, Drag wie bisher"
    why_human: "Die Wischgeste ist nur in Chromium (CDP) geprüft, nicht in iOS Safari."
  - test: "Echtes iPhone: Optik der Bottom-Nav"
    expected: "Icon und Beschriftung je Zelle als Block mittig"
    why_human: "Visueller Eindruck, Safe-Area auf dem Gerät"
  - test: "Nach dem Push: CI-Lauf (Linux) prüfen"
    expected: "Job e2e installiert Chromium und WebKit, die neuen Specs sind grün, deploy läuft"
    why_human: "Nicht gepusht, Linux-WebKit lokal nicht prüfbar"
---

# Quick-Task 261231-fn7: Verifikationsbericht

**Ziel:** (1) Bottom-Nav-Inhalt mittig, (2) Tipp außerhalb schließt modale Dialoge, (3) Board mobil bis "Spalte hinzufügen" wischbar.
**Status:** human_needed. Im Code und in den Tests wurde keine Lücke gefunden. Offen sind eine Entscheidung und die Prüfungen am Gerät und in der CI.
**Stand:** Diff `fd8a6fe..HEAD`, Erstverifikation.

## Must-haves

| # | Aussage | Status | Beleg |
|---|---------|--------|-------|
| 1 | Bottom-Nav-Block mittig, oben und unten gleich (2 px) | VERIFIED | `nav.css` `justify-content: center`; `expectCentered` in A (390 px) und A2 (320 px) grün |
| 2 | iPhone 15: Tipp außerhalb schließt Palette und Kontakt-Dialog ohne Durchklicken | VERIFIED (Emulation) | `iphone-touch.spec.js` nutzt `devices['iPhone 15']` und `touchscreen.tap`, URL-Prüfung; grün |
| 3 | Alle modalen Dialoge nutzen die zentrale Hilfe; wie Esc, Kontakt wie X | VERIFIED | Einziges `showModal()` steht in `ui/dialog.js`; `openDialog` bindet; `contacts/controller.js` bindet `closeLikeX` |
| 4 | Verwerfen-Rückfrage bei Änderungen (Aufgabe, Kontakt) | VERIFIED | X (`task/dialog.js` Z. 689) und `cancel` (Z. 346) nutzen dieselbe `dirty()`-Logik; Tests grün (Aufgabe im Querformat) |
| 5 | Tipp oder Ziehen innen und von innen nach außen schließt nicht | VERIFIED | Start und Ende müssen außerhalb liegen; `palette.spec.js` und `iphone-touch.spec.js` grün |
| 6 | Wischen, Pinch, touchcancel schließen nicht | VERIFIED | `dialog-touch-dismiss.spec.js` (7 Tests, CDP) grün |
| 7 | Schließen auch ohne Backdrop-click | VERIFIED (nachgestellt) | `touchend`-Pfad; beide iOS-Tests grün |
| 8 | CI-Job e2e installiert Chromium und WebKit | VERIFIED (statisch) | `ci-deploy.yml`: `install --with-deps chromium webkit` |
| 9 | Board per Touch bis "Spalte hinzufügen" wischbar und bedienbar | VERIFIED (Chromium) | `board.css` Snap-Punkt für `.column-add`; `board-touch-scroll.spec.js` (3 Tests) grün |
| 10 | DnD und Tastatur-/Menü-Alternative unverändert | VERIFIED | `dnd.js` ohne Diff; `dnd.spec.js` (10 Tests) grün |

## Abdeckung der Dialoge

Erfasst per grep nach `showModal`, `openDialog` und `<dialog>`:

| Dialog | Anbindung | Tipp außerhalb im iPhone-Hochformat |
|---|---|---|
| Palette, Tastaturhilfe | `openDialog` | ja |
| Kontakt anlegen/bearbeiten | eigener Handler | ja |
| Kontakt-Löschkonflikt | `openDialog` | ja |
| Spalten (Umbenennen, WIP, Löschen) | `openDialog` | ja |
| Labels und Label-Löschbestätigung | `openDialog` (Bestätigung neu statt `showModal`) | ja |
| Import, Leeren, Löschen, Konto löschen | `openDialog`, `cancel` sperrt bei laufender Operation | ja |
| Lightbox | `openDialog` | laut CSS ja (Höhe nach Inhalt), kein eigener Test |
| Aufgabe, Archiv | `openDialog` | **nein, bildschirmfüllend** |

`styleguide.html` (`sg-dialog`) läuft über `initDialogs` und damit ebenfalls über `openDialog`.

## Ausgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| Sechs angeforderte Specs, `--project=edge --workers=2` | 56 passed |
| Zusätzlich contacts, task-dialog, archive, attachments, columns, labels, settings, data, dialog-announcer, board, draft-restore, server-notices, keyboard, a11y | 359 passed (11,5 min) |
| `npm run test:fast` | Exit 0; Server 178 passed, 28 DB-Tests bzw. Suiten übersprungen (kein Postgres) |
| `git diff fd8a6fe..HEAD -- playwright.config.js` | leer; `retries: 1`, `failOnFlakyTests: true` |
| `test/unit`, `src/i18n` | keine Änderung (Budgets und Schlüssel unverändert) |
| Debt-Marker in den neuen Dateien | keine |

Die volle Suite (651 Tests laut SUMMARY) und der WebKit-Lauf über `ALL_BROWSERS` wurden nicht wiederholt.

## Abschwächung bestehender Tests

In `mobile-shell.spec.js` wurde die Assertion "Icon-Linie" (`spread(icon.cy) <= 1`) entfernt und durch `expectCentered` ersetzt. Beide Vorgaben schließen sich beim zweizeiligen Eintrag aus, die neue folgt dem Nutzerauftrag (im Testkommentar und als E-01 dokumentiert). Alle übrigen Assertions sind unverändert. Das ist keine Lockerung.

## Hinweise (nicht blockierend)

- Der SUMMARY ist noch nicht committet (untracked).
- Die Tabelle im SUMMARY nennt Archiv und Aufgabe "schließen wie X", ohne dort die Einschränkung zu wiederholen; sie steht weiter unten unter "Abweichungen".
- Tipp außerhalb wirkt jetzt auch als Mausklick am Desktop (E-03), also bei allen genannten Dialogen.

---

_Verifier: Claude (gsd-verifier)_
