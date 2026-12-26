
## Aus Plan 10-06: flaky Tests in der statischen E2E-Suite

Bei `failOnFlakyTests: true` lassen diese Tests `npm run test:e2e` fehlschlagen, obwohl der Retry besteht. Ursache nicht untersucht.

- Voller Lauf (532 bestanden, 2 flaky): `a11y.spec.js:262` (Palette mit aktiver Option), `data.spec.js:60` (Export)
- Teillauf settings/a11y/data (215 bestanden, 2 flaky): `a11y.spec.js:253` (Filter-Popover), `a11y.spec.js:320` (Export-Erinnerung)

## Aus Plan 10-11

- Flaky (auch in 10-10 gemeldet): `auth.spec.js:171` "WR-05: Kontowechsel in anderem Tab" bricht gelegentlich mit `net::ERR_ABORTED` bei `page.goto('/settings')` ab, der Retry besteht.
- `10-UI-SPEC.md`, "Login-Fehlerzustände", beschreibt Verhalten, das `login.js` nicht umsetzt (vorbestehend, nicht Teil von WR-03): Bei 429 keine zeitgesteuerte Sperre per `aria-disabled`; bei `INVALID_CREDENTIALS` wird das Passwortfeld nicht geleert. Entscheidung offen: Code oder Vertrag anpassen.

## Aus Plan 10-12: E2E-Fehlschläge außerhalb des Umfangs

Voller Lauf von `npm run test:e2e` nach 10-12: 554 bestanden, 4 fehlgeschlagen, 6 flaky.

- `layout.spec.js:176` (1280 px und 390 px): `locator('.auth-card')` trifft auf `/signup` zwei Elemente, weil `signup.html` seit Phase 10 zusätzlich `#closed-card` enthält. Vorschlag: im Test `.auth-card:not([hidden])` verwenden.
- `network.spec.js:71` und `:90`: `GET /api/auth/config` liefert im statischen Betrieb 404, der Browser protokolliert das als Konsolenfehler (auf `/login` und `/signup`). Vorher durch den `networkidle`-Timeout verdeckt. Entscheidung offen: 404 im Test ausnehmen oder `scripts/serve.mjs` die Route ohne Fehlerstatus und ohne JSON beantworten lassen (im statischen Hosting bliebe die Meldung).
- Flaky: `a11y.spec.js:204` und `:336`, `attachments.spec.js:84`, `auth.spec.js:103`, `dashboard.spec.js:85`, `dnd.spec.js:125`. `auth.spec.js` allein: 14 von 14 grün.
