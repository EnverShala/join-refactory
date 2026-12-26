
## Aus Plan 10-06: flaky Tests in der statischen E2E-Suite

Bei `failOnFlakyTests: true` lassen diese Tests `npm run test:e2e` fehlschlagen, obwohl der Retry besteht. Ursache nicht untersucht.

- Voller Lauf (532 bestanden, 2 flaky): `a11y.spec.js:262` (Palette mit aktiver Option), `data.spec.js:60` (Export)
- Teillauf settings/a11y/data (215 bestanden, 2 flaky): `a11y.spec.js:253` (Filter-Popover), `a11y.spec.js:320` (Export-Erinnerung)

## Aus Plan 10-11

- Flaky (auch in 10-10 gemeldet): `auth.spec.js:171` "WR-05: Kontowechsel in anderem Tab" bricht gelegentlich mit `net::ERR_ABORTED` bei `page.goto('/settings')` ab, der Retry besteht.
- `10-UI-SPEC.md`, "Login-Fehlerzustände", beschreibt Verhalten, das `login.js` nicht umsetzt (vorbestehend, nicht Teil von WR-03): Bei 429 keine zeitgesteuerte Sperre per `aria-disabled`; bei `INVALID_CREDENTIALS` wird das Passwortfeld nicht geleert. Entscheidung offen: Code oder Vertrag anpassen.
