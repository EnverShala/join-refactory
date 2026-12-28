
## Aus Plan 10-06: flaky Tests in der statischen E2E-Suite (erledigt, Quick-Task 261228-1to)

Bei `failOnFlakyTests: true` lassen diese Tests `npm run test:e2e` fehlschlagen, obwohl der Retry besteht. Ursache nicht untersucht.

- Voller Lauf (532 bestanden, 2 flaky): `a11y.spec.js:262` (Palette mit aktiver Option), `data.spec.js:60` (Export)
- Teillauf settings/a11y/data (215 bestanden, 2 flaky): `a11y.spec.js:253` (Filter-Popover), `a11y.spec.js:320` (Export-Erinnerung)

Nachtrag Quick-Task 261228-ivr zu `data.spec.js` (Export): nicht reproduziert (40 Wiederholungen mit 6 Workern, 232 Tests aus data und a11y mit 3 Workern, ohne Fehlschlag; ein Lastlauf mit 6 Workern wurde nach 231 von 928 Tests ohne Fehlschlag vom System wegen Speichermangels beendet). Die Ursache ist nicht belegt. Vorbeugend gehärtet: Toast- und "Letzter Export"-Prüfung direkt nach dem Download, Gast-Klick erst nach dem Boot.

## Aus Plan 10-11

- [erledigt, Quick-Task 261228-1to] Flaky (auch in 10-10 gemeldet): `auth.spec.js:171` "WR-05: Kontowechsel in anderem Tab" bricht gelegentlich mit `net::ERR_ABORTED` bei `page.goto('/settings')` ab, der Retry besteht.
- [erledigt, Quick-Task 261228-ivr] `10-UI-SPEC.md`, "Login-Fehlerzustände", beschreibt Verhalten, das `login.js` nicht umsetzt (vorbestehend, nicht Teil von WR-03): Bei 429 keine zeitgesteuerte Sperre per `aria-disabled`; bei `INVALID_CREDENTIALS` wird das Passwortfeld nicht geleert. Entscheidung: Code an den Vertrag angepasst (aria-disabled-Sperre mit Retry-After, Default 30 s; Passwort geleert bei INVALID_CREDENTIALS).

## Aus Plan 10-12: E2E-Fehlschläge außerhalb des Umfangs (erledigt, Quick-Task 261228-1to)

Voller Lauf von `npm run test:e2e` nach 10-12: 554 bestanden, 4 fehlgeschlagen, 6 flaky.

- `layout.spec.js:176` (1280 px und 390 px): `locator('.auth-card')` trifft auf `/signup` zwei Elemente, weil `signup.html` seit Phase 10 zusätzlich `#closed-card` enthält. Vorschlag: im Test `.auth-card:not([hidden])` verwenden.
- `network.spec.js:71` und `:90`: `GET /api/auth/config` liefert im statischen Betrieb 404, der Browser protokolliert das als Konsolenfehler (auf `/login` und `/signup`). Vorher durch den `networkidle`-Timeout verdeckt. Entscheidung offen: 404 im Test ausnehmen oder `scripts/serve.mjs` die Route ohne Fehlerstatus und ohne JSON beantworten lassen (im statischen Hosting bliebe die Meldung).
- Flaky: `a11y.spec.js:204` und `:336`, `attachments.spec.js:84`, `auth.spec.js:103`, `dashboard.spec.js:85`, `dnd.spec.js:125`. `auth.spec.js` allein: 14 von 14 grün.

Stand nach Quick-Task 261228-1to: voller statischer Lauf mit 3 Workern 565 bestanden, 0 flaky, 0 fehlgeschlagen; Server-E2E 15 von 15.
Ursachen und Grenzen des Nachweises stehen in `.planning/quick/261228-1to-e2e-suite-gruen-nach-phase-10/261228-1to-SUMMARY.md`.

## Aus Quick-Task 261228-ivr

- [erledigt] Im Abschlusslauf flaky und im Test behoben: `board.spec.js:51` und `keyboard-flow.spec.js:46` (Bedienung vor dem Boot), `filter.spec.js:135` (Schnappschuss vor dem Neurendern).
- [erledigt, Quick-Task 261228-lhb] `controller.settled()` in `src/board/controller.js` wartete nicht auf das Neurendern nach Task-Änderungen (`load2`). Lösung: `settled()` wartet jetzt auf Laden und `load2`-Neurendern; die Umgehung in `filter.spec.js` ist entfernt, `palette.spec.js`, `dashboard.spec.js` und `perf-inp.spec.js` brauchten keine Änderung.
