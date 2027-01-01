---
phase: quick-270101-kiq
plan: 05
subsystem: styles/auth, e2e
tags: [safe-area, iphone, a11y, nachbesserung]
requires: [270101-kiq-01]
provides: [Safe-Area auf Seiten ohne App-Shell]
affects: [login.html, signup.html, index.html]
key-files:
  modified:
    - styles/components/auth.css
    - test/e2e/pwa-shell.spec.js
    - .planning/MORNING-CHECKS.md
decisions:
  - "Eine Body-Regel body:not(:has(.app)) mit den --safe-* Tokens statt max()-Polsterung an Kopf, Fuß und Inhalt. Das ist die kleinste Änderung (74 B gzip), und sie deckt auch index.html ab."
metrics:
  completed: 2027-01-01
  tasks: 3
  files: 3
---

# Quick 270101-kiq Plan 05: Safe-Area auf den Anmeldeseiten (Nachbesserung nach Verifikation)

Login, Registrierung und Start polstern den Body jetzt um die Safe-Area. Damit liegen Logo, Darstellungs-Knopf, Formular und Fußlinks auch im Querformat nicht mehr unter Notch oder Home-Indikator.

## Lücke

Die Verifikation fand 20 von 21 Must-haves erfüllt. `login.html`, `signup.html` und `index.html` haben `viewport-fit=cover`, aber `styles/components/auth.css` nutzte keine `--safe-*` Tokens. Bei 852×393 mit 47 px seitlichem Inset standen Logo und Darstellungs-Knopf 16 px vom Rand.

## Lösung

- `auth.css`: eine neue Regel `body:not(:has(.app)) { padding: var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left); }`.
  - Die App-Seiten sind nicht betroffen, denn `.app` polstert sich selbst.
  - Rechts- und Hilfeseiten sind ebenfalls nicht betroffen: Sie haben kein `viewport-fit=cover`, dort ist `env()` 0.
- Ohne Inset bleibt alles pixelgleich. Mit Inset addiert sich der Abstand zum bisherigen Innenabstand (quer: Logo bei 63 px). Ein `max()` an Kopf, Fuß und Inhalt hätte etwa die dreifache Menge CSS gebraucht.
- Toasts und das Darstellungsmenü sind bereits abgedeckt:
  - Die mobile Toast-Regel rechnet `--safe-bottom` schon ein.
  - Das Menü wird am Auslöser positioniert und wandert deshalb mit.

## Tests

- **Neu in `test/e2e/pwa-shell.spec.js`** (je für /login und /signup, Safe-Area per CSSOM simuliert wie die übrigen Tests der Datei):
  - **Ohne Inset:** Logo 16 px vom linken Rand, Knopf 16 px vom rechten Rand, Fußlinks 24 px vom unteren Rand, also wie bisher.
  - **Querformat 852×393, 47 px seitlich, 21 px unten:** Logo, Knopf, Formular und alle Fußlinks liegen innerhalb der Safe-Area.
  - **Hochformat 390×844, 47 px oben, 34 px unten:** Logo unter der Notch, Fußlinks über dem Home-Indikator.
- **RED:** Vor dem Fix schlugen beide Tests fehl (Logo links 16 px bei erwarteten ≥ 46,5 px), auch in der Wiederholung. **GREEN:** Nach dem Fix bestanden beide.
- **Läufe:**

| Lauf | Ergebnis |
|---|---|
| `npm run lint` | grün |
| `npm run contrast` | 1430 Prüfungen, alle AA |
| `npm run test:unit` (inklusive Budget) | 808/808 bestanden, 0 fehlgeschlagen |
| E2E (Edge, 2 Worker): pwa-shell, iphone-design, auth, a11y, i18n, reflow-320, cls, layout, legal | 304 bestanden, 0 fehlgeschlagen, 0 flaky, 0 übersprungen, 8,8 min |

## Budget (B gzip, CRLF)

| Seite | vorher | nachher | Budget | Reserve |
|---|---|---|---|---|
| CSS der App-Seiten (board, contacts, dashboard, index, login, signup) | 29395 | 29469 | 29696 | 227 |
| CSS settings | 30398 | 30472 | 30720 | 248 |

Keine Anhebung, `test/unit/budget.test.mjs` ist unverändert.

## Commits

| Commit | Inhalt |
|---|---|
| dc8174f | test: Safe-Area-Geometrie für Login und Registrierung (rot) |
| ca28265 | fix: Safe-Area auf Seiten ohne App-Shell |
| 207c6f4 | docs: MORNING-CHECKS E-22 |

## Abweichungen vom Auftrag

Statt `max()` an `.auth-head`, `.auth-foot` und `.auth-main` gibt es eine einzige Body-Polsterung, die sich zum bisherigen Innenabstand addiert. Der Auftrag erlaubte ausdrücklich „max() bzw. calc“ als kleinste korrekte Änderung. Die Body-Regel wirkt additiv wie `calc` und ist am sparsamsten.

## Handprüfung

Auf dem echten iPhone die Safe-Areas jetzt auch für Login und Registrierung prüfen, im Hoch- und im Querformat (siehe E-22).

## Self-Check: PASSED

- `styles/components/auth.css` und `test/e2e/pwa-shell.spec.js` sind geändert und committet.
- Die Commits dc8174f, ca28265 und 207c6f4 sind vorhanden.

## Abnahme auf dem Endstand von main (c958608, nach der Nachbesserung, Orchestrator)

- `npm run test:fast`: grün (Lint, Kontrast 1430 Prüfungen AA, deps, Unit 808/808, Server 178/178)
- Statische E2E (Edge, 2 Worker): **743/743 bestanden, 0 fehlgeschlagen, 0 flaky**. Der erste Lauf wurde bei 549/743 vom System wegen Speichermangel beendet (ohne Fehlschlag); der Rest lief in zwei Abschnitten: palette bis theme 186/186 (3,7 min), iphone-design und iphone-touch 14/14 (36 s). Abgleich per `--list`: alle 743 Tests genau einmal grün.
- Server-E2E (`npm run test:e2e:server`, Test-DB): **371/371 bestanden, 0 fehlgeschlagen, 0 flaky** (17,9 min)
- Docker danach wie vorher: join-db-test-1 gestoppt, join-db-1 unverändert.
